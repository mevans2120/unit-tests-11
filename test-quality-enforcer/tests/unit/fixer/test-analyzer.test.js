/**
 * Unit tests for Test Analyzer
 */

const path = require('path');
const { testAnalyzer } = require('../../../src/fixer/test-analyzer');
const {
  readTestFile,
  parseTestCode,
  inferSourceFilePath,
  extractAllTests
} = require('../../../src/fixer/test-analyzer');

describe('Test Analyzer', () => {
  describe('parseTestCode', () => {
    test('should parse valid JavaScript test code', () => {
      const code = `
        test('sample test', () => {
          expect(true).toBe(true);
        });
      `;

      const ast = parseTestCode(code);

      expect(ast).toBeDefined();
      expect(ast.type).toBe('File');
      expect(ast.program).toBeDefined();
    });

    test('should throw error for invalid code', () => {
      const invalidCode = 'this is not valid code {{{';

      expect(() => parseTestCode(invalidCode)).toThrow();
    });

    test('should throw error for non-string input', () => {
      expect(() => parseTestCode(null)).toThrow('Code must be a non-empty string');
      expect(() => parseTestCode(undefined)).toThrow('Code must be a non-empty string');
      expect(() => parseTestCode(123)).toThrow('Code must be a non-empty string');
    });
  });

  describe('inferSourceFilePath', () => {
    test('should infer source path from .test.js file', () => {
      const testPath = '/project/src/utils.test.js';
      const sourcePath = inferSourceFilePath(testPath);

      expect(sourcePath).toBe('/project/src/utils.js');
    });

    test('should infer source path from .spec.ts file', () => {
      const testPath = '/project/src/components/Button.spec.ts';
      const sourcePath = inferSourceFilePath(testPath);

      expect(sourcePath).toBe('/project/src/components/Button.ts');
    });

    test('should handle __tests__ directory', () => {
      const testPath = '/project/src/__tests__/utils.test.js';
      const sourcePath = inferSourceFilePath(testPath);

      expect(sourcePath).toBe('/project/src/utils.js');
    });

    test('should handle tests directory', () => {
      const testPath = '/project/tests/utils.test.js';
      const sourcePath = inferSourceFilePath(testPath);

      expect(sourcePath).toBe('/project/src/utils.js');
    });

    test('should return null for non-test files', () => {
      const regularPath = '/project/src/utils.js';
      const sourcePath = inferSourceFilePath(regularPath);

      expect(sourcePath).toBeNull();
    });
  });

  describe('extractAllTests', () => {
    test('should extract all tests from code', async () => {
      const testFilePath = path.join(
        __dirname,
        '../../fixtures/sample-test-files/failing-assertion.test.js'
      );

      const tests = await extractAllTests(testFilePath);

      expect(tests).toBeInstanceOf(Array);
      expect(tests.length).toBeGreaterThan(0);
      expect(tests[0]).toHaveProperty('name');
      expect(tests[0]).toHaveProperty('start');
      expect(tests[0]).toHaveProperty('end');
    });
  });
});
