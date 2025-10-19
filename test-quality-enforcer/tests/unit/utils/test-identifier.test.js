/**
 * Unit tests for Test Identifier Utilities
 */

const {
  SEPARATOR,
  generateTestId,
  parseTestId,
  isValidTestId,
  normalizeTestName,
  buildHierarchicalTestName,
  getFileNameFromTestId,
  getTestSuiteName
} = require('../../../src/utils/test-identifier');

describe('Test Identifier Utils', () => {
  describe('generateTestId', () => {
    test('should generate test ID from file path and test name', () => {
      const id = generateTestId('src/utils.test.js', 'should handle null input');
      expect(id).toBe('src/utils.test.js::should handle null input');
    });

    test('should normalize file path by removing leading ./', () => {
      const id = generateTestId('./src/utils.test.js', 'test name');
      expect(id).toBe('src/utils.test.js::test name');
    });

    test('should throw error for empty file path', () => {
      expect(() => generateTestId('', 'test')).toThrow('filePath must be a non-empty string');
    });

    test('should throw error for null file path', () => {
      expect(() => generateTestId(null, 'test')).toThrow('filePath must be a non-empty string');
    });

    test('should throw error for empty test name', () => {
      expect(() => generateTestId('file.js', '')).toThrow('testName must be a non-empty string');
    });

    test('should throw error for null test name', () => {
      expect(() => generateTestId('file.js', null)).toThrow('testName must be a non-empty string');
    });

    test('should handle test names with separators', () => {
      const id = generateTestId('file.js', 'Suite > Subsuite > test');
      expect(id).toBe('file.js::Suite > Subsuite > test');
    });
  });

  describe('parseTestId', () => {
    test('should parse test ID into components', () => {
      const result = parseTestId('src/utils.test.js::should handle null input');
      expect(result).toEqual({
        filePath: 'src/utils.test.js',
        testName: 'should handle null input'
      });
    });

    test('should handle test names with :: in them', () => {
      const result = parseTestId('file.js::test::with::colons');
      expect(result).toEqual({
        filePath: 'file.js',
        testName: 'test::with::colons'
      });
    });

    test('should throw error for invalid format', () => {
      expect(() => parseTestId('invalid-format')).toThrow('Invalid test identifier format');
    });

    test('should throw error for empty test ID', () => {
      expect(() => parseTestId('')).toThrow('testId must be a non-empty string');
    });

    test('should throw error for null test ID', () => {
      expect(() => parseTestId(null)).toThrow('testId must be a non-empty string');
    });

    test('should throw error for test ID with empty file path', () => {
      expect(() => parseTestId('::test name')).toThrow('Both file path and test name must be non-empty');
    });

    test('should throw error for test ID with empty test name', () => {
      expect(() => parseTestId('file.js::')).toThrow('Both file path and test name must be non-empty');
    });
  });

  describe('isValidTestId', () => {
    test('should return true for valid test ID', () => {
      expect(isValidTestId('src/file.js::test name')).toBe(true);
    });

    test('should return false for invalid format', () => {
      expect(isValidTestId('invalid-format')).toBe(false);
    });

    test('should return false for empty string', () => {
      expect(isValidTestId('')).toBe(false);
    });

    test('should return false for null', () => {
      expect(isValidTestId(null)).toBe(false);
    });

    test('should return false for undefined', () => {
      expect(isValidTestId(undefined)).toBe(false);
    });

    test('should return false for number', () => {
      expect(isValidTestId(123)).toBe(false);
    });
  });

  describe('normalizeTestName', () => {
    test('should remove extra whitespace', () => {
      expect(normalizeTestName('test   with   spaces')).toBe('test with spaces');
    });

    test('should trim leading and trailing whitespace', () => {
      expect(normalizeTestName('  test name  ')).toBe('test name');
    });

    test('should handle newlines and tabs', () => {
      expect(normalizeTestName('test\n\twith\twhitespace')).toBe('test with whitespace');
    });

    test('should throw error for empty string', () => {
      expect(() => normalizeTestName('')).toThrow('testName must be a non-empty string');
    });

    test('should throw error for whitespace-only string', () => {
      expect(() => normalizeTestName('   ')).toThrow('testName must be a non-empty string');
    });

    test('should throw error for null', () => {
      expect(() => normalizeTestName(null)).toThrow('testName must be a non-empty string');
    });
  });

  describe('buildHierarchicalTestName', () => {
    test('should build hierarchical test name from describe blocks', () => {
      const result = buildHierarchicalTestName(['Suite', 'Subsuite'], 'test name');
      expect(result).toBe('Suite > Subsuite > test name');
    });

    test('should handle empty describe blocks array', () => {
      const result = buildHierarchicalTestName([], 'test name');
      expect(result).toBe('test name');
    });

    test('should filter out empty describe blocks', () => {
      const result = buildHierarchicalTestName(['Suite', '', 'Subsuite'], 'test');
      expect(result).toBe('Suite > Subsuite > test');
    });

    test('should normalize describe blocks and test name', () => {
      const result = buildHierarchicalTestName(['  Suite  ', 'Sub  suite'], '  test  ');
      expect(result).toBe('Suite > Sub suite > test');
    });

    test('should throw error for non-array describe blocks', () => {
      expect(() => buildHierarchicalTestName('not-array', 'test')).toThrow('describeBlocks must be an array');
    });

    test('should throw error for null describe blocks', () => {
      expect(() => buildHierarchicalTestName(null, 'test')).toThrow('describeBlocks must be an array');
    });

    test('should throw error for empty test name', () => {
      expect(() => buildHierarchicalTestName([], '')).toThrow('testName must be a non-empty string');
    });

    test('should handle single describe block', () => {
      const result = buildHierarchicalTestName(['Suite'], 'test');
      expect(result).toBe('Suite > test');
    });
  });

  describe('getFileNameFromTestId', () => {
    test('should extract file name from test ID', () => {
      const fileName = getFileNameFromTestId('src/utils/helper.test.js::test name');
      expect(fileName).toBe('helper.test.js');
    });

    test('should handle file in root directory', () => {
      const fileName = getFileNameFromTestId('test.js::test name');
      expect(fileName).toBe('test.js');
    });

    test('should handle deep nested paths', () => {
      const fileName = getFileNameFromTestId('a/b/c/d/file.js::test');
      expect(fileName).toBe('file.js');
    });

    test('should throw error for invalid test ID', () => {
      expect(() => getFileNameFromTestId('invalid')).toThrow('Invalid test identifier format');
    });
  });

  describe('getTestSuiteName', () => {
    test('should extract top-level suite name', () => {
      const suite = getTestSuiteName('Suite > Subsuite > test');
      expect(suite).toBe('Suite');
    });

    test('should return test name if no suite', () => {
      const suite = getTestSuiteName('test name');
      expect(suite).toBe('test name');
    });

    test('should handle test name with single suite', () => {
      const suite = getTestSuiteName('Suite > test');
      expect(suite).toBe('Suite');
    });

    test('should throw error for empty string', () => {
      expect(() => getTestSuiteName('')).toThrow('testName must be a non-empty string');
    });

    test('should throw error for null', () => {
      expect(() => getTestSuiteName(null)).toThrow('testName must be a non-empty string');
    });

    test('should handle whitespace around separators', () => {
      const suite = getTestSuiteName('  Suite  >  Subsuite  >  test  ');
      expect(suite).toBe('Suite');
    });
  });

  describe('SEPARATOR constant', () => {
    test('should export separator constant', () => {
      expect(SEPARATOR).toBe('::');
    });
  });
});
