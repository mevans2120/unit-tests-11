/**
 * Tests for jest-parser.js
 */

const fs = require('fs').promises;
const path = require('path');
const { parse, determineFailureType, isValidResult } = require('../../../src/parsers/jest-parser');

describe('jest-parser', () => {
  let jestAllPassOutput;
  let jestAssertionFailureOutput;
  let jestSnapshotFailureOutput;
  let jestAsyncFailureOutput;

  beforeAll(async () => {
    const fixturesPath = path.join(__dirname, '../../fixtures/sample-test-outputs');

    jestAllPassOutput = await fs.readFile(
      path.join(fixturesPath, 'jest-all-pass.txt'),
      'utf-8'
    );

    jestAssertionFailureOutput = await fs.readFile(
      path.join(fixturesPath, 'jest-assertion-failure.txt'),
      'utf-8'
    );

    jestSnapshotFailureOutput = await fs.readFile(
      path.join(fixturesPath, 'jest-snapshot-failure.txt'),
      'utf-8'
    );

    jestAsyncFailureOutput = await fs.readFile(
      path.join(fixturesPath, 'jest-async-failure.txt'),
      'utf-8'
    );
  });

  describe('parse - all passing tests', () => {
    test('should parse Jest output with all passing tests', () => {
      const result = parse(jestAllPassOutput);

      expect(result.framework).toBe('jest');
      expect(result.totalTests).toBe(5);
      expect(result.passedTests).toBe(5);
      expect(result.failedTests).toBe(0);
      expect(result.failures).toHaveLength(0);
    });

    test('should extract duration', () => {
      const result = parse(jestAllPassOutput);

      expect(result.duration).toBeGreaterThan(0);
      expect(result.duration).toBeLessThan(10000); // Should be less than 10 seconds
    });
  });

  describe('parse - assertion failure', () => {
    test('should parse Jest output with assertion failure', () => {
      const result = parse(jestAssertionFailureOutput);

      expect(result.framework).toBe('jest');
      expect(result.totalTests).toBe(5);
      expect(result.passedTests).toBe(4);
      expect(result.failedTests).toBe(1);
      expect(result.failures).toHaveLength(1);
    });

    test('should extract failure details', () => {
      const result = parse(jestAssertionFailureOutput);
      const failure = result.failures[0];

      expect(failure.testName).toContain('should handle null input');
      expect(failure.filePath).toContain('utils.test.js');
      expect(failure.errorMessage).toBeTruthy();
    });

    test('should extract expected and actual values', () => {
      const result = parse(jestAssertionFailureOutput);
      const failure = result.failures[0];

      expect(failure.expected).toBe('default');
      expect(failure.actual).toBe(null);
    });

    test('should extract stack trace', () => {
      const result = parse(jestAssertionFailureOutput);
      const failure = result.failures[0];

      expect(failure.stackTrace).toBeTruthy();
      expect(failure.lineNumber).toBe(13);
    });

    test('should generate test ID', () => {
      const result = parse(jestAssertionFailureOutput);
      const failure = result.failures[0];

      expect(failure.testId).toBeTruthy();
      expect(failure.testId).toContain('::');
    });
  });

  describe('parse - snapshot failure', () => {
    test('should parse snapshot failure', () => {
      const result = parse(jestSnapshotFailureOutput);

      expect(result.failures).toHaveLength(1);
    });

    test('should detect snapshot failure type', () => {
      const result = parse(jestSnapshotFailureOutput);
      const failure = result.failures[0];

      expect(failure.failureType).toBe('snapshot');
    });

    test('should extract snapshot diff', () => {
      const result = parse(jestSnapshotFailureOutput);
      const failure = result.failures[0];

      expect(failure.errorMessage).toContain('toMatchSnapshot');
    });
  });

  describe('parse - async/timeout failure', () => {
    test('should parse timeout failure', () => {
      const result = parse(jestAsyncFailureOutput);

      expect(result.failures).toHaveLength(1);
    });

    test('should detect timeout failure type', () => {
      const result = parse(jestAsyncFailureOutput);
      const failure = result.failures[0];

      expect(failure.failureType).toBe('timeout');
    });

    test('should extract timeout message', () => {
      const result = parse(jestAsyncFailureOutput);
      const failure = result.failures[0];

      expect(failure.errorMessage).toContain('timeout');
    });
  });

  describe('determineFailureType', () => {
    test('should detect assertion failures', () => {
      const message = 'expect(received).toBe(expected)';
      expect(determineFailureType(message)).toBe('assertion');
    });

    test('should detect snapshot failures', () => {
      const message = 'expect(value).toMatchSnapshot()';
      expect(determineFailureType(message)).toBe('snapshot');
    });

    test('should detect timeout failures', () => {
      const message = 'Exceeded timeout of 5000 ms';
      expect(determineFailureType(message)).toBe('timeout');
    });

    test('should detect runtime errors', () => {
      const message = 'Cannot read property "foo" of undefined';
      expect(determineFailureType(message)).toBe('runtime-error');
    });

    test('should detect mock failures', () => {
      const message = 'mock function was called';
      expect(determineFailureType(message)).toBe('mock');
    });

    test('should default to assertion for unknown', () => {
      const message = 'Some unknown error';
      expect(determineFailureType(message)).toBe('assertion');
    });
  });

  describe('isValidResult', () => {
    test('should validate correct result structure', () => {
      const result = parse(jestAllPassOutput);
      expect(isValidResult(result)).toBe(true);
    });

    test('should invalidate incorrect structure', () => {
      expect(isValidResult(null)).toBe(false);
      expect(isValidResult({})).toBe(false);
      expect(isValidResult({ totalTests: 5 })).toBe(false);
    });
  });

  describe('edge cases', () => {
    test('should handle empty output', () => {
      const result = parse('');

      expect(result.framework).toBe('jest');
      expect(result.totalTests).toBe(0);
      expect(result.failures).toHaveLength(0);
    });

    test('should handle null output', () => {
      const result = parse(null);

      expect(result.framework).toBe('jest');
      expect(result.totalTests).toBe(0);
    });

    test('should handle malformed output gracefully', () => {
      const result = parse('some random text that is not jest output');

      expect(result.framework).toBe('jest');
      expect(result.failures).toHaveLength(0);
    });
  });
});
