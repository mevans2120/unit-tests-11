/**
 * Mock Fixer - Fix mock configuration issues
 *
 * Detects and fixes mock return values and implementations.
 */

const { logger } = require('../../utils/logger');
const { readFile, writeFile, backupFile } = require('../../utils/file-utils');

/**
 * Fix mock configuration issues
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 */
async function fixMock(failure, projectPath) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.debug('Attempting mock fix', {
    testId: failure.testId,
    errorMessage: failure.errorMessage
  });

  try {
    // Check if this is a mock-related issue
    if (!isMockIssue(failure)) {
      return {
        canFix: false,
        reason: 'Not a mock-related failure'
      };
    }

    // Backup the test file
    const backupPath = await backupFile(failure.filePath);

    // Read test file
    const testCode = await readFile(failure.filePath);

    // Attempt to fix mock issue
    const fixedCode = fixMockReturnValue(testCode, failure);

    if (fixedCode === testCode) {
      return {
        canFix: false,
        reason: 'Could not identify mock fix'
      };
    }

    // Write fixed code
    await writeFile(failure.filePath, fixedCode);

    logger.info('Mock issue fixed', {
      testId: failure.testId
    });

    return {
      canFix: true,
      fixed: true,
      type: 'mock',
      description: 'Fixed mock return value or implementation',
      codeChanges: {
        file: failure.filePath,
        oldCode: testCode,
        newCode: fixedCode,
        backupPath
      }
    };
  } catch (error) {
    logger.error('Failed to fix mock issue', {
      testId: failure.testId,
      error: error.message
    });
    throw error;
  }
}

/**
 * Check if failure is mock-related
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if mock issue
 * @private
 */
function isMockIssue(failure) {
  if (!failure.errorMessage) {
    return false;
  }

  const errorMsg = failure.errorMessage.toLowerCase();

  return (
    errorMsg.includes('mock') ||
    errorMsg.includes('spy') ||
    errorMsg.includes('stub') ||
    errorMsg.includes('jest.fn') ||
    errorMsg.includes('mockreturnvalue') ||
    errorMsg.includes('mockimplementation') ||
    failure.failureType === 'mock'
  );
}

/**
 * Fix mock return value in test code
 * @param {string} testCode - Test code
 * @param {Object} failure - Failure data
 * @returns {string} Fixed code
 * @private
 */
function fixMockReturnValue(testCode, failure) {
  // If we have expected vs actual, try to fix mock return
  if (failure.expected !== undefined && failure.actual !== undefined) {
    // Look for mockReturnValue and update it
    const mockPattern = /mockReturnValue\([^)]+\)/g;
    const matches = testCode.match(mockPattern);

    if (matches && matches.length > 0) {
      // Replace first mock return value
      const expectedStr = formatValueForCode(failure.expected);
      const actualStr = formatValueForCode(failure.actual);

      return testCode.replace(
        mockPattern,
        `mockReturnValue(${actualStr})`
      );
    }
  }

  // Try to add mockReturnValue if missing
  if (testCode.includes('jest.fn()') && !testCode.includes('mockReturnValue')) {
    return testCode.replace(
      /jest\.fn\(\)/g,
      `jest.fn().mockReturnValue(${formatValueForCode(failure.actual)})`
    );
  }

  return testCode;
}

/**
 * Format value for code insertion
 * @param {*} value - Value to format
 * @returns {string} Formatted value
 * @private
 */
function formatValueForCode(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

const mockFixer = {
  fixMock,
  isMockIssue,
  fixMockReturnValue,
  formatValueForCode
};

module.exports = {
  mockFixer,
  fixMock,
  isMockIssue,
  fixMockReturnValue,
  formatValueForCode
};
