/**
 * Unit tests for Validation Utilities
 */

const {
  validateNonEmptyString,
  validateNumberInRange,
  validateBoolean,
  validateArray,
  validateObject,
  validateEnum,
  validateFilePath,
  validateTestId,
  validateTimestamp,
  validateConfig
} = require('../../../src/utils/validation');

describe('Validation Utils', () => {
  describe('validateNonEmptyString', () => {
    test('should validate non-empty string', () => {
      expect(validateNonEmptyString('test', 'field')).toBe(true);
    });

    test('should throw error for empty string', () => {
      expect(() => validateNonEmptyString('', 'field')).toThrow('field must be a non-empty string');
    });

    test('should throw error for whitespace-only string', () => {
      expect(() => validateNonEmptyString('   ', 'field')).toThrow('field must be a non-empty string');
    });

    test('should throw error for non-string', () => {
      expect(() => validateNonEmptyString(123, 'field')).toThrow('field must be a non-empty string');
    });

    test('should throw error for null', () => {
      expect(() => validateNonEmptyString(null, 'field')).toThrow('field must be a non-empty string');
    });
  });

  describe('validateNumberInRange', () => {
    test('should validate number in range', () => {
      expect(validateNumberInRange(5, 'field', 0, 10)).toBe(true);
    });

    test('should validate number at minimum', () => {
      expect(validateNumberInRange(0, 'field', 0, 10)).toBe(true);
    });

    test('should validate number at maximum', () => {
      expect(validateNumberInRange(10, 'field', 0, 10)).toBe(true);
    });

    test('should throw error for number below minimum', () => {
      expect(() => validateNumberInRange(-1, 'field', 0, 10)).toThrow('field must be between 0 and 10');
    });

    test('should throw error for number above maximum', () => {
      expect(() => validateNumberInRange(11, 'field', 0, 10)).toThrow('field must be between 0 and 10');
    });

    test('should throw error for non-number', () => {
      expect(() => validateNumberInRange('5', 'field', 0, 10)).toThrow('field must be a number');
    });

    test('should throw error for NaN', () => {
      expect(() => validateNumberInRange(NaN, 'field', 0, 10)).toThrow('field must be a number');
    });
  });

  describe('validateBoolean', () => {
    test('should validate true', () => {
      expect(validateBoolean(true, 'field')).toBe(true);
    });

    test('should validate false', () => {
      expect(validateBoolean(false, 'field')).toBe(true);
    });

    test('should throw error for non-boolean', () => {
      expect(() => validateBoolean('true', 'field')).toThrow('field must be a boolean');
    });

    test('should throw error for number', () => {
      expect(() => validateBoolean(1, 'field')).toThrow('field must be a boolean');
    });
  });

  describe('validateArray', () => {
    test('should validate array', () => {
      expect(validateArray([1, 2, 3], 'field')).toBe(true);
    });

    test('should validate empty array', () => {
      expect(validateArray([], 'field')).toBe(true);
    });

    test('should throw error for non-array', () => {
      expect(() => validateArray('not array', 'field')).toThrow('field must be an array');
    });

    test('should validate minimum length', () => {
      expect(validateArray([1, 2], 'field', { minLength: 2 })).toBe(true);
    });

    test('should throw error for array below minimum length', () => {
      expect(() => validateArray([1], 'field', { minLength: 2 })).toThrow('field must have at least 2 items');
    });

    test('should validate maximum length', () => {
      expect(validateArray([1, 2], 'field', { maxLength: 2 })).toBe(true);
    });

    test('should throw error for array above maximum length', () => {
      expect(() => validateArray([1, 2, 3], 'field', { maxLength: 2 })).toThrow('field must have at most 2 items');
    });

    test('should validate array items', () => {
      const itemValidator = (item, name) => {
        if (typeof item !== 'number') throw new Error('must be number');
      };
      expect(validateArray([1, 2, 3], 'field', { itemValidator })).toBe(true);
    });

    test('should throw error for invalid array item', () => {
      const itemValidator = (item, name) => {
        if (typeof item !== 'number') throw new Error('must be number');
      };
      expect(() => validateArray([1, 'two', 3], 'field', { itemValidator })).toThrow('field[1]: must be number');
    });
  });

  describe('validateObject', () => {
    test('should validate object', () => {
      expect(validateObject({ key: 'value' }, 'field')).toBe(true);
    });

    test('should validate empty object', () => {
      expect(validateObject({}, 'field')).toBe(true);
    });

    test('should throw error for non-object', () => {
      expect(() => validateObject('not object', 'field')).toThrow('field must be an object');
    });

    test('should throw error for null', () => {
      expect(() => validateObject(null, 'field')).toThrow('field must be an object');
    });

    test('should throw error for array', () => {
      expect(() => validateObject([], 'field')).toThrow('field must be an object');
    });

    test('should validate required fields', () => {
      expect(validateObject({ a: 1, b: 2 }, 'field', { requiredFields: ['a', 'b'] })).toBe(true);
    });

    test('should throw error for missing required field', () => {
      expect(() => validateObject({ a: 1 }, 'field', { requiredFields: ['a', 'b'] }))
        .toThrow('field is missing required field: b');
    });

    test('should validate field values', () => {
      const fieldValidators = {
        age: (val, name) => {
          if (typeof val !== 'number') throw new Error('must be number');
        }
      };
      expect(validateObject({ age: 25 }, 'field', { fieldValidators })).toBe(true);
    });

    test('should throw error for invalid field value', () => {
      const fieldValidators = {
        age: (val, name) => {
          if (typeof val !== 'number') throw new Error('must be number');
        }
      };
      expect(() => validateObject({ age: 'twenty' }, 'field', { fieldValidators }))
        .toThrow('field.age: must be number');
    });
  });

  describe('validateEnum', () => {
    test('should validate enum value', () => {
      expect(validateEnum('red', 'field', ['red', 'green', 'blue'])).toBe(true);
    });

    test('should throw error for invalid enum value', () => {
      expect(() => validateEnum('yellow', 'field', ['red', 'green', 'blue']))
        .toThrow('field must be one of: red, green, blue. Got: yellow');
    });

    test('should handle number enums', () => {
      expect(validateEnum(1, 'field', [1, 2, 3])).toBe(true);
    });
  });

  describe('validateFilePath', () => {
    test('should validate file path', () => {
      expect(validateFilePath('src/utils/file.js', 'field')).toBe(true);
    });

    test('should throw error for empty path', () => {
      expect(() => validateFilePath('', 'field')).toThrow('field must be a non-empty string');
    });

    test('should throw error for path with null character', () => {
      expect(() => validateFilePath('path\0file', 'field')).toThrow('field contains invalid characters');
    });
  });

  describe('validateTestId', () => {
    test('should validate test identifier', () => {
      expect(validateTestId('file.js::test name', 'field')).toBe(true);
    });

    test('should throw error for missing separator', () => {
      expect(() => validateTestId('file.js test name', 'field'))
        .toThrow('field must be in format "file-path::test-name"');
    });

    test('should throw error for empty file path', () => {
      expect(() => validateTestId('::test name', 'field'))
        .toThrow('field must have both file path and test name');
    });

    test('should throw error for empty test name', () => {
      expect(() => validateTestId('file.js::', 'field'))
        .toThrow('field must have both file path and test name');
    });
  });

  describe('validateTimestamp', () => {
    test('should validate ISO timestamp', () => {
      expect(validateTimestamp('2024-01-15T14:30:22Z', 'field')).toBe(true);
    });

    test('should validate ISO timestamp with milliseconds', () => {
      expect(validateTimestamp('2024-01-15T14:30:22.123Z', 'field')).toBe(true);
    });

    test('should throw error for invalid timestamp', () => {
      expect(() => validateTimestamp('invalid', 'field')).toThrow('field must be a valid ISO timestamp');
    });

    test('should throw error for empty string', () => {
      expect(() => validateTimestamp('', 'field')).toThrow('field must be a non-empty string');
    });
  });

  describe('validateConfig', () => {
    let validConfig;

    beforeEach(() => {
      validConfig = {
        enabled: true,
        maxAttemptsPerTest: 3,
        coverageThresholds: {
          lines: 80,
          branches: 80,
          functions: 80,
          statements: 80
        },
        performanceThresholds: {
          maxSuiteTime: 30000,
          maxTestTime: 1000,
          avgTestTime: 250
        },
        excludePatterns: ['**/*.integration.test.js'],
        reportPath: './test-reports',
        autoFix: true,
        verboseLogging: false
      };
    });

    test('should validate valid config', () => {
      expect(validateConfig(validConfig)).toBe(true);
    });

    test('should throw error for missing required field', () => {
      delete validConfig.enabled;
      expect(() => validateConfig(validConfig)).toThrow('config is missing required field: enabled');
    });

    test('should throw error for invalid enabled type', () => {
      validConfig.enabled = 'true';
      expect(() => validateConfig(validConfig)).toThrow('config.enabled must be a boolean');
    });

    test('should throw error for maxAttemptsPerTest out of range', () => {
      validConfig.maxAttemptsPerTest = 0;
      expect(() => validateConfig(validConfig)).toThrow('config.maxAttemptsPerTest must be between 1 and 10');
    });

    test('should throw error for missing coverage threshold field', () => {
      delete validConfig.coverageThresholds.lines;
      expect(() => validateConfig(validConfig))
        .toThrow('config.coverageThresholds is missing required field: lines');
    });

    test('should throw error for coverage threshold out of range', () => {
      validConfig.coverageThresholds.lines = 101;
      expect(() => validateConfig(validConfig))
        .toThrow('config.coverageThresholds.lines must be between 0 and 100');
    });

    test('should throw error for missing performance threshold field', () => {
      delete validConfig.performanceThresholds.maxSuiteTime;
      expect(() => validateConfig(validConfig))
        .toThrow('config.performanceThresholds is missing required field: maxSuiteTime');
    });

    test('should throw error for invalid excludePatterns', () => {
      validConfig.excludePatterns = 'not an array';
      expect(() => validateConfig(validConfig)).toThrow('config.excludePatterns must be an array');
    });

    test('should throw error for empty excludePattern item', () => {
      validConfig.excludePatterns = [''];
      expect(() => validateConfig(validConfig))
        .toThrow('config.excludePatterns[0] must be a non-empty string');
    });

    test('should throw error for invalid reportPath', () => {
      validConfig.reportPath = '';
      expect(() => validateConfig(validConfig)).toThrow('config.reportPath must be a non-empty string');
    });

    test('should throw error for invalid autoFix type', () => {
      validConfig.autoFix = 'yes';
      expect(() => validateConfig(validConfig)).toThrow('config.autoFix must be a boolean');
    });

    test('should throw error for invalid verboseLogging type', () => {
      validConfig.verboseLogging = 1;
      expect(() => validateConfig(validConfig)).toThrow('config.verboseLogging must be a boolean');
    });
  });
});
