/**
 * Validation Utilities - Functions for validating data structures and inputs
 *
 * Provides validation functions for configuration, state, and other data structures.
 */

/**
 * Validate that a value is a non-empty string
 * @param {*} value - Value to validate
 * @param {string} fieldName - Field name for error messages
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${fieldName} must be a non-empty string`);
  }
  return true;
}

/**
 * Validate that a value is a number within a range
 * @param {*} value - Value to validate
 * @param {string} fieldName - Field name for error messages
 * @param {number} min - Minimum value (inclusive)
 * @param {number} max - Maximum value (inclusive)
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateNumberInRange(value, fieldName, min, max) {
  if (typeof value !== 'number' || isNaN(value)) {
    throw new Error(`${fieldName} must be a number`);
  }

  if (value < min || value > max) {
    throw new Error(`${fieldName} must be between ${min} and ${max}`);
  }

  return true;
}

/**
 * Validate that a value is a boolean
 * @param {*} value - Value to validate
 * @param {string} fieldName - Field name for error messages
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateBoolean(value, fieldName) {
  if (typeof value !== 'boolean') {
    throw new Error(`${fieldName} must be a boolean`);
  }
  return true;
}

/**
 * Validate that a value is an array
 * @param {*} value - Value to validate
 * @param {string} fieldName - Field name for error messages
 * @param {Object} options - Validation options
 * @param {number} options.minLength - Minimum array length
 * @param {number} options.maxLength - Maximum array length
 * @param {Function} options.itemValidator - Validator function for each item
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateArray(value, fieldName, options = {}) {
  if (!Array.isArray(value)) {
    throw new Error(`${fieldName} must be an array`);
  }

  const { minLength, maxLength, itemValidator } = options;

  if (minLength !== undefined && value.length < minLength) {
    throw new Error(`${fieldName} must have at least ${minLength} items`);
  }

  if (maxLength !== undefined && value.length > maxLength) {
    throw new Error(`${fieldName} must have at most ${maxLength} items`);
  }

  if (itemValidator) {
    value.forEach((item, index) => {
      try {
        itemValidator(item, `${fieldName}[${index}]`);
      } catch (error) {
        throw new Error(`${fieldName}[${index}]: ${error.message}`);
      }
    });
  }

  return true;
}

/**
 * Validate that a value is an object
 * @param {*} value - Value to validate
 * @param {string} fieldName - Field name for error messages
 * @param {Object} options - Validation options
 * @param {string[]} options.requiredFields - Required field names
 * @param {Object} options.fieldValidators - Map of field names to validator functions
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateObject(value, fieldName, options = {}) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${fieldName} must be an object`);
  }

  const { requiredFields = [], fieldValidators = {} } = options;

  // Check required fields
  for (const field of requiredFields) {
    if (!(field in value)) {
      throw new Error(`${fieldName} is missing required field: ${field}`);
    }
  }

  // Validate fields
  for (const [field, validator] of Object.entries(fieldValidators)) {
    if (field in value) {
      try {
        validator(value[field], `${fieldName}.${field}`);
      } catch (error) {
        throw new Error(`${fieldName}.${field}: ${error.message}`);
      }
    }
  }

  return true;
}

/**
 * Validate enum value (value must be one of allowed values)
 * @param {*} value - Value to validate
 * @param {string} fieldName - Field name for error messages
 * @param {Array} allowedValues - Array of allowed values
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateEnum(value, fieldName, allowedValues) {
  if (!allowedValues.includes(value)) {
    throw new Error(
      `${fieldName} must be one of: ${allowedValues.join(', ')}. Got: ${value}`
    );
  }
  return true;
}

/**
 * Validate file path format
 * @param {string} filePath - File path to validate
 * @param {string} fieldName - Field name for error messages
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateFilePath(filePath, fieldName) {
  validateNonEmptyString(filePath, fieldName);

  // Check for invalid characters (very basic validation)
  if (filePath.includes('\0')) {
    throw new Error(`${fieldName} contains invalid characters`);
  }

  return true;
}

/**
 * Validate test identifier format (file-path::test-name)
 * @param {string} testId - Test identifier to validate
 * @param {string} fieldName - Field name for error messages
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateTestId(testId, fieldName) {
  validateNonEmptyString(testId, fieldName);

  if (!testId.includes('::')) {
    throw new Error(`${fieldName} must be in format "file-path::test-name"`);
  }

  const parts = testId.split('::');
  if (parts.length < 2 || !parts[0] || !parts.slice(1).join('::')) {
    throw new Error(`${fieldName} must have both file path and test name`);
  }

  return true;
}

/**
 * Validate ISO timestamp string
 * @param {string} timestamp - Timestamp to validate
 * @param {string} fieldName - Field name for error messages
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateTimestamp(timestamp, fieldName) {
  validateNonEmptyString(timestamp, fieldName);

  const date = new Date(timestamp);
  if (isNaN(date.getTime())) {
    throw new Error(`${fieldName} must be a valid ISO timestamp`);
  }

  return true;
}

/**
 * Validate configuration object structure
 * @param {Object} config - Configuration object to validate
 * @returns {boolean} True if valid
 * @throws {Error} If validation fails
 */
function validateConfig(config) {
  validateObject(config, 'config', {
    requiredFields: [
      'enabled',
      'maxAttemptsPerTest',
      'coverageThresholds',
      'performanceThresholds',
      'excludePatterns',
      'reportPath',
      'autoFix',
      'verboseLogging'
    ]
  });

  validateBoolean(config.enabled, 'config.enabled');
  validateNumberInRange(config.maxAttemptsPerTest, 'config.maxAttemptsPerTest', 1, 10);

  // Validate coverage thresholds
  validateObject(config.coverageThresholds, 'config.coverageThresholds', {
    requiredFields: ['lines', 'branches', 'functions', 'statements']
  });

  for (const key of ['lines', 'branches', 'functions', 'statements']) {
    validateNumberInRange(
      config.coverageThresholds[key],
      `config.coverageThresholds.${key}`,
      0,
      100
    );
  }

  // Validate performance thresholds
  validateObject(config.performanceThresholds, 'config.performanceThresholds', {
    requiredFields: ['maxSuiteTime', 'maxTestTime', 'avgTestTime']
  });

  for (const key of ['maxSuiteTime', 'maxTestTime', 'avgTestTime']) {
    validateNumberInRange(
      config.performanceThresholds[key],
      `config.performanceThresholds.${key}`,
      0,
      Number.MAX_SAFE_INTEGER
    );
  }

  validateArray(config.excludePatterns, 'config.excludePatterns', {
    itemValidator: (item, name) => validateNonEmptyString(item, name)
  });

  validateNonEmptyString(config.reportPath, 'config.reportPath');
  validateBoolean(config.autoFix, 'config.autoFix');
  validateBoolean(config.verboseLogging, 'config.verboseLogging');

  return true;
}

module.exports = {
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
};
