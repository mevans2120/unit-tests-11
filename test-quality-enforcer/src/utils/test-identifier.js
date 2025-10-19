/**
 * Test Identifier Utilities - Functions for generating and parsing test identifiers
 *
 * Test identifiers use the format: {file-path}::{test-name}
 * This ensures unique identification of tests across the entire test suite.
 */

/**
 * Test identifier separator
 */
const SEPARATOR = '::';

/**
 * Generate a unique test identifier from file path and test name
 * @param {string} filePath - Path to the test file
 * @param {string} testName - Name of the test (can include describe blocks)
 * @returns {string} Test identifier in format "file-path::test-name"
 */
function generateTestId(filePath, testName) {
  if (!filePath || typeof filePath !== 'string') {
    throw new Error('filePath must be a non-empty string');
  }

  if (!testName || typeof testName !== 'string') {
    throw new Error('testName must be a non-empty string');
  }

  // Normalize file path (remove leading ./)
  const normalizedPath = filePath.replace(/^\.\//, '');

  return `${normalizedPath}${SEPARATOR}${testName}`;
}

/**
 * Parse a test identifier into its components
 * @param {string} testId - Test identifier in format "file-path::test-name"
 * @returns {Object} Object with filePath and testName properties
 */
function parseTestId(testId) {
  if (!testId || typeof testId !== 'string') {
    throw new Error('testId must be a non-empty string');
  }

  const separatorIndex = testId.indexOf(SEPARATOR);

  if (separatorIndex === -1) {
    throw new Error(`Invalid test identifier format: ${testId}. Expected format: "file-path::test-name"`);
  }

  const filePath = testId.substring(0, separatorIndex);
  const testName = testId.substring(separatorIndex + SEPARATOR.length);

  if (!filePath || !testName) {
    throw new Error(`Invalid test identifier: ${testId}. Both file path and test name must be non-empty`);
  }

  return {
    filePath,
    testName
  };
}

/**
 * Validate test identifier format
 * @param {string} testId - Test identifier to validate
 * @returns {boolean} True if valid, false otherwise
 */
function isValidTestId(testId) {
  if (!testId || typeof testId !== 'string') {
    return false;
  }

  try {
    parseTestId(testId);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Normalize test name by removing extra whitespace and special characters
 * @param {string} testName - Test name to normalize
 * @returns {string} Normalized test name
 */
function normalizeTestName(testName) {
  if (!testName || typeof testName !== 'string') {
    throw new Error('testName must be a non-empty string');
  }

  // Remove extra whitespace and trim
  const normalized = testName
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    throw new Error('testName must be a non-empty string');
  }

  return normalized;
}

/**
 * Build hierarchical test name from describe blocks and test name
 * @param {string[]} describeBlocks - Array of describe block names
 * @param {string} testName - Test name
 * @returns {string} Hierarchical test name (e.g., "Parent > Child > test name")
 */
function buildHierarchicalTestName(describeBlocks, testName) {
  if (!Array.isArray(describeBlocks)) {
    throw new Error('describeBlocks must be an array');
  }

  if (!testName || typeof testName !== 'string') {
    throw new Error('testName must be a non-empty string');
  }

  const normalizedBlocks = describeBlocks
    .filter(block => block && typeof block === 'string')
    .map(block => normalizeTestName(block));

  const normalizedTest = normalizeTestName(testName);

  if (normalizedBlocks.length === 0) {
    return normalizedTest;
  }

  return `${normalizedBlocks.join(' > ')} > ${normalizedTest}`;
}

/**
 * Extract file name from test identifier
 * @param {string} testId - Test identifier
 * @returns {string} File name without path
 */
function getFileNameFromTestId(testId) {
  const { filePath } = parseTestId(testId);
  const parts = filePath.split('/');
  return parts[parts.length - 1];
}

/**
 * Extract test suite name from hierarchical test name
 * @param {string} testName - Hierarchical test name (e.g., "Suite > Subsuite > test")
 * @returns {string} Top-level suite name
 */
function getTestSuiteName(testName) {
  if (!testName || typeof testName !== 'string') {
    throw new Error('testName must be a non-empty string');
  }

  const parts = testName.split('>').map(part => part.trim());
  return parts.length > 1 ? parts[0] : testName;
}

module.exports = {
  SEPARATOR,
  generateTestId,
  parseTestId,
  isValidTestId,
  normalizeTestName,
  buildHierarchicalTestName,
  getFileNameFromTestId,
  getTestSuiteName
};
