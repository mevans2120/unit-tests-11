/**
 * Tests for test-detector.js
 */

const {
  detectTestCommand,
  shouldExcludeCommand,
  shouldExcludeFile,
  extractTestFilesFromCommand,
  analyzeToolExecution,
  getTestFilePatterns
} = require('../../../src/detection/test-detector');

describe('test-detector', () => {
  describe('detectTestCommand', () => {
    test('should detect valid test commands', () => {
      const result = detectTestCommand('npm test');
      expect(result).not.toBeNull();
      expect(result.isTest).toBe(true);
      expect(result.command).toBe('npm test');
    });

    test('should detect framework from command', () => {
      const result = detectTestCommand('npx jest');
      expect(result).not.toBeNull();
      expect(result.framework).toBe('jest');
    });

    test('should return null for non-test commands', () => {
      expect(detectTestCommand('npm install')).toBeNull();
      expect(detectTestCommand('npm run build')).toBeNull();
    });

    test('should handle invalid input', () => {
      expect(detectTestCommand(null)).toBeNull();
      expect(detectTestCommand(undefined)).toBeNull();
      expect(detectTestCommand('')).toBeNull();
    });

    test('should trim whitespace', () => {
      const result = detectTestCommand('  npm test  ');
      expect(result).not.toBeNull();
      expect(result.command).toBe('npm test');
    });
  });

  describe('shouldExcludeCommand', () => {
    test('should exclude e2e tests', () => {
      const excludePatterns = ['**/*.e2e.test.js'];
      expect(shouldExcludeCommand('npm test:e2e', excludePatterns)).toBe(true);
    });

    test('should exclude integration tests', () => {
      const excludePatterns = ['**/*.integration.test.js'];
      expect(shouldExcludeCommand('npm test:integration', excludePatterns)).toBe(true);
    });

    test('should not exclude regular tests', () => {
      const excludePatterns = ['**/*.e2e.test.js'];
      expect(shouldExcludeCommand('npm test', excludePatterns)).toBe(false);
    });

    test('should handle empty exclude patterns', () => {
      expect(shouldExcludeCommand('npm test', [])).toBe(false);
    });

    test('should handle invalid input', () => {
      expect(shouldExcludeCommand(null, [])).toBe(false);
      expect(shouldExcludeCommand('npm test', null)).toBe(false);
    });
  });

  describe('shouldExcludeFile', () => {
    test('should exclude files matching patterns', () => {
      const patterns = ['**/*.e2e.test.js', '**/integration/**'];

      expect(shouldExcludeFile('test/auth.e2e.test.js', patterns)).toBe(true);
      expect(shouldExcludeFile('test/integration/api.test.js', patterns)).toBe(true);
    });

    test('should not exclude non-matching files', () => {
      const patterns = ['**/*.e2e.test.js'];

      expect(shouldExcludeFile('test/auth.test.js', patterns)).toBe(false);
    });

    test('should handle empty patterns', () => {
      expect(shouldExcludeFile('test/auth.test.js', [])).toBe(false);
    });

    test('should handle invalid input', () => {
      expect(shouldExcludeFile(null, [])).toBe(false);
      expect(shouldExcludeFile('test.js', null)).toBe(false);
    });
  });

  describe('extractTestFilesFromCommand', () => {
    test('should extract test files from command', () => {
      const files = extractTestFilesFromCommand('jest src/utils.test.js');
      expect(files).toContain('src/utils.test.js');
    });

    test('should extract multiple test files', () => {
      const files = extractTestFilesFromCommand('jest src/utils.test.js src/auth.test.js');
      expect(files).toHaveLength(2);
      expect(files).toContain('src/utils.test.js');
      expect(files).toContain('src/auth.test.js');
    });

    test('should ignore flags', () => {
      const files = extractTestFilesFromCommand('jest --coverage src/utils.test.js');
      expect(files).toHaveLength(1);
      expect(files[0]).toBe('src/utils.test.js');
    });

    test('should return empty array for commands without files', () => {
      const files = extractTestFilesFromCommand('npm test');
      expect(files).toEqual([]);
    });

    test('should handle invalid input', () => {
      expect(extractTestFilesFromCommand(null)).toEqual([]);
      expect(extractTestFilesFromCommand('')).toEqual([]);
    });
  });

  describe('analyzeToolExecution', () => {
    test('should analyze bash tool with test command', () => {
      const result = analyzeToolExecution(
        'bash',
        { command: 'npm test' },
        'test output',
        {}
      );

      expect(result).not.toBeNull();
      expect(result.shouldProcess).toBe(true);
      expect(result.isTest).toBe(true);
    });

    test('should extract command from string input', () => {
      const result = analyzeToolExecution(
        'bash',
        'npm test',
        'test output',
        {}
      );

      expect(result).not.toBeNull();
      expect(result.command).toBe('npm test');
    });

    test('should return null for non-shell tools', () => {
      const result = analyzeToolExecution(
        'read',
        'file.txt',
        'content',
        {}
      );

      expect(result).toBeNull();
    });

    test('should return null for non-test commands', () => {
      const result = analyzeToolExecution(
        'bash',
        'npm install',
        'output',
        {}
      );

      expect(result).toBeNull();
    });

    test('should exclude commands based on patterns', () => {
      const result = analyzeToolExecution(
        'bash',
        'npm test:e2e',
        'output',
        { excludePatterns: ['**/*.e2e.test.js'] }
      );

      expect(result).toBeNull();
    });
  });

  describe('getTestFilePatterns', () => {
    test('should return array of test file patterns', () => {
      const patterns = getTestFilePatterns();

      expect(Array.isArray(patterns)).toBe(true);
      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns).toContain('**/*.test.js');
      expect(patterns).toContain('**/*.spec.js');
    });
  });
});
