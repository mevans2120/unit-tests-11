/**
 * Tests for output-parser-factory.js
 */

const fs = require('fs').promises;
const path = require('path');
const {
  parse,
  parseWithFramework,
  getParser,
  getSupportedFrameworks,
  isFrameworkSupported,
  isValidResult,
  isValidFailure,
  getParserMetadata
} = require('../../../src/parsers/output-parser-factory');

describe('output-parser-factory', () => {
  let jestOutput;
  let vitestOutput;
  let mochaOutput;

  beforeAll(async () => {
    const fixturesPath = path.join(__dirname, '../../fixtures/sample-test-outputs');

    jestOutput = await fs.readFile(
      path.join(fixturesPath, 'jest-all-pass.txt'),
      'utf-8'
    );

    vitestOutput = await fs.readFile(
      path.join(fixturesPath, 'vitest-all-pass.txt'),
      'utf-8'
    );

    mochaOutput = await fs.readFile(
      path.join(fixturesPath, 'mocha-spec-pass.txt'),
      'utf-8'
    );
  });

  describe('parse', () => {
    test('should auto-detect and parse Jest output', () => {
      const result = parse(jestOutput);

      expect(result.framework).toBe('jest');
      expect(result.totalTests).toBeGreaterThan(0);
    });

    test('should auto-detect and parse Vitest output', () => {
      const result = parse(vitestOutput);

      expect(result.framework).toBe('vitest');
      expect(result.totalTests).toBeGreaterThan(0);
    });

    test('should auto-detect and parse Mocha output', () => {
      const result = parse(mochaOutput);

      expect(result.framework).toBe('mocha');
      expect(result.totalTests).toBeGreaterThan(0);
    });

    test('should use specified framework', () => {
      const result = parse(jestOutput, 'jest');

      expect(result.framework).toBe('jest');
    });

    test('should fallback to generic parser for unknown output', () => {
      const result = parse('random output');

      expect(result).toBeDefined();
      expect(result.framework).toBe('generic');
    });

    test('should handle null output', () => {
      const result = parse(null);

      expect(result).toBeDefined();
      expect(result.totalTests).toBe(0);
    });
  });

  describe('parseWithFramework', () => {
    test('should parse with explicit framework', () => {
      const result = parseWithFramework(jestOutput, 'jest');

      expect(result.framework).toBe('jest');
    });

    test('should use generic parser for unknown framework', () => {
      const result = parseWithFramework('test output', 'unknown');

      expect(result.framework).toBe('generic');
    });
  });

  describe('getParser', () => {
    test('should return Jest parser', () => {
      const parser = getParser('jest');
      expect(parser).toBeDefined();
      expect(parser.parse).toBeDefined();
    });

    test('should return Vitest parser', () => {
      const parser = getParser('vitest');
      expect(parser).toBeDefined();
    });

    test('should return Mocha parser', () => {
      const parser = getParser('mocha');
      expect(parser).toBeDefined();
    });

    test('should return generic parser for unknown framework', () => {
      const parser = getParser('unknown');
      expect(parser).toBeDefined();
    });

    test('should handle null framework', () => {
      const parser = getParser(null);
      expect(parser).toBeDefined();
    });
  });

  describe('getSupportedFrameworks', () => {
    test('should return array of supported frameworks', () => {
      const frameworks = getSupportedFrameworks();

      expect(Array.isArray(frameworks)).toBe(true);
      expect(frameworks).toContain('jest');
      expect(frameworks).toContain('vitest');
      expect(frameworks).toContain('mocha');
      expect(frameworks).not.toContain('generic'); // Generic should not be in list
    });
  });

  describe('isFrameworkSupported', () => {
    test('should return true for supported frameworks', () => {
      expect(isFrameworkSupported('jest')).toBe(true);
      expect(isFrameworkSupported('vitest')).toBe(true);
      expect(isFrameworkSupported('mocha')).toBe(true);
    });

    test('should return true for generic', () => {
      expect(isFrameworkSupported('generic')).toBe(true);
    });

    test('should return false for unsupported frameworks', () => {
      expect(isFrameworkSupported('unknown')).toBe(false);
      expect(isFrameworkSupported('pytest')).toBe(false);
    });

    test('should handle case insensitivity', () => {
      expect(isFrameworkSupported('JEST')).toBe(true);
      expect(isFrameworkSupported('Jest')).toBe(true);
    });

    test('should handle null/undefined', () => {
      expect(isFrameworkSupported(null)).toBe(false);
      expect(isFrameworkSupported(undefined)).toBe(false);
    });
  });

  describe('isValidResult', () => {
    test('should validate correct result structure', () => {
      const validResult = {
        framework: 'jest',
        totalTests: 5,
        passedTests: 5,
        failedTests: 0,
        failures: []
      };

      expect(isValidResult(validResult)).toBe(true);
    });

    test('should invalidate missing fields', () => {
      const invalidResult = {
        framework: 'jest',
        totalTests: 5
      };

      expect(isValidResult(invalidResult)).toBe(false);
    });

    test('should invalidate wrong types', () => {
      const invalidResult = {
        framework: 'jest',
        totalTests: '5', // Should be number
        passedTests: 5,
        failedTests: 0,
        failures: []
      };

      expect(isValidResult(invalidResult)).toBe(false);
    });

    test('should validate failures array', () => {
      const validResult = {
        framework: 'jest',
        totalTests: 1,
        passedTests: 0,
        failedTests: 1,
        failures: [{
          testName: 'test',
          filePath: 'file.js',
          errorMessage: 'error'
        }]
      };

      expect(isValidResult(validResult)).toBe(true);
    });

    test('should invalidate invalid failures', () => {
      const invalidResult = {
        framework: 'jest',
        totalTests: 1,
        passedTests: 0,
        failedTests: 1,
        failures: [{ incomplete: 'object' }]
      };

      expect(isValidResult(invalidResult)).toBe(false);
    });
  });

  describe('isValidFailure', () => {
    test('should validate correct failure structure', () => {
      const validFailure = {
        testName: 'should work',
        filePath: 'test.js',
        errorMessage: 'failed'
      };

      expect(isValidFailure(validFailure)).toBe(true);
    });

    test('should invalidate missing fields', () => {
      const invalidFailure = {
        testName: 'should work'
      };

      expect(isValidFailure(invalidFailure)).toBe(false);
    });

    test('should invalidate wrong types', () => {
      const invalidFailure = {
        testName: 123,
        filePath: 'test.js',
        errorMessage: 'failed'
      };

      expect(isValidFailure(invalidFailure)).toBe(false);
    });
  });

  describe('getParserMetadata', () => {
    test('should return metadata for Jest', () => {
      const metadata = getParserMetadata('jest');

      expect(metadata).toBeDefined();
      expect(metadata.name).toBeTruthy();
      expect(metadata.version).toBeTruthy();
      expect(Array.isArray(metadata.supports)).toBe(true);
    });

    test('should return metadata for each framework', () => {
      const jestMeta = getParserMetadata('jest');
      const vitestMeta = getParserMetadata('vitest');
      const mochaMeta = getParserMetadata('mocha');

      expect(jestMeta.name).toBe('Jest Parser');
      expect(vitestMeta.name).toBe('Vitest Parser');
      expect(mochaMeta.name).toBe('Mocha Parser');
    });

    test('should return generic metadata for unknown', () => {
      const metadata = getParserMetadata('unknown');

      expect(metadata.name).toBe('Generic Parser');
    });
  });

  describe('error handling', () => {
    test('should handle parser errors gracefully', () => {
      // This should not throw even with malformed output
      const result = parse('completely invalid output that will cause errors');

      expect(result).toBeDefined();
      expect(result.framework).toBeTruthy();
    });
  });
});
