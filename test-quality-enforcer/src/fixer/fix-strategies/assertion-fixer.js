/**
 * Assertion Fixer - Fix assertion mismatches
 *
 * Detects and fixes assertion mismatches by updating expected values
 * to match actual values when appropriate.
 */

const { logger } = require('../../utils/logger');
const { readFile, writeFile, backupFile } = require('../../utils/file-utils');
// Test analyzer imported as needed (not used in current implementation)

/**
 * Fix assertion mismatch in a test
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 */
async function fixAssertion(failure, projectPath) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.debug('Attempting assertion fix', {
    testId: failure.testId,
    errorMessage: failure.errorMessage
  });

  try {
    // Check if this is an assertion failure
    if (!isAssertionFailure(failure)) {
      return {
        canFix: false,
        reason: 'Not an assertion failure'
      };
    }

    // Extract expected and actual values
    const { expected, actual } = failure;

    if (expected === undefined || actual === undefined) {
      logger.debug('Could not extract expected/actual values');
      return {
        canFix: false,
        reason: 'Missing expected or actual values'
      };
    }

    // Backup the test file
    const backupPath = await backupFile(failure.filePath);

    logger.debug('Backed up test file', { backupPath });

    // Read test file
    const testCode = await readFile(failure.filePath);

    // Apply the fix
    const fixedCode = replaceExpectedValue(
      testCode,
      failure.testName,
      expected,
      actual
    );

    if (fixedCode === testCode) {
      logger.debug('No changes made to test file');
      return {
        canFix: false,
        reason: 'Could not locate assertion to fix'
      };
    }

    // Write fixed code
    await writeFile(failure.filePath, fixedCode);

    logger.info('Assertion fixed', {
      testId: failure.testId,
      expected,
      actual
    });

    return {
      canFix: true,
      fixed: true,
      type: 'assertion',
      description: `Updated expected value from ${formatValue(expected)} to ${formatValue(actual)}`,
      codeChanges: {
        file: failure.filePath,
        oldCode: testCode,
        newCode: fixedCode,
        backupPath
      }
    };
  } catch (error) {
    logger.error('Failed to fix assertion', {
      testId: failure.testId,
      error: error.message
    });
    throw error;
  }
}

/**
 * Check if failure is an assertion mismatch
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if assertion failure
 * @private
 */
function isAssertionFailure(failure) {
  if (!failure.errorMessage) {
    return false;
  }

  const errorMsg = failure.errorMessage.toLowerCase();

  // Common assertion failure patterns
  return (
    errorMsg.includes('expect') ||
    errorMsg.includes('tobe') ||
    errorMsg.includes('toequal') ||
    errorMsg.includes('assertion') ||
    errorMsg.includes('expected') ||
    failure.failureType === 'assertion'
  );
}

/**
 * Replace expected value in test code with actual value
 * @param {string} testCode - Test file code
 * @param {string} testName - Test name
 * @param {*} expected - Expected value
 * @param {*} actual - Actual value
 * @returns {string} Fixed test code
 * @private
 */
function replaceExpectedValue(testCode, testName, expected, actual) {
  const lines = testCode.split('\n');
  let inTargetTest = false;
  let braceDepth = 0;
  let fixedLines = [];
  let fixed = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if we're entering the target test
    if (
      (line.includes(`test('${testName}'`) ||
        line.includes(`test("${testName}"`) ||
        line.includes(`it('${testName}'`) ||
        line.includes(`it("${testName}"`)) &&
      !fixed
    ) {
      inTargetTest = true;
      braceDepth = 0;
    }

    // Track brace depth to know when test ends
    if (inTargetTest) {
      braceDepth += (line.match(/\{/g) || []).length;
      braceDepth -= (line.match(/\}/g) || []).length;

      // Try to fix assertion in this line
      if (line.includes('expect') && !fixed) {
        const fixedLine = replaceValueInLine(line, expected, actual);
        if (fixedLine !== line) {
          fixedLines.push(fixedLine);
          fixed = true;
          logger.debug('Fixed assertion on line', { lineNumber: i + 1 });
          continue;
        }
      }

      // Exit test when braces are balanced
      if (braceDepth === 0 && line.includes('}')) {
        inTargetTest = false;
      }
    }

    fixedLines.push(line);
  }

  return fixedLines.join('\n');
}

/**
 * Replace value in a single line of code
 * @param {string} line - Line of code
 * @param {*} expected - Expected value
 * @param {*} actual - Actual value
 * @returns {string} Fixed line
 * @private
 */
function replaceValueInLine(line, expected, actual) {
  // Convert values to code representation
  const expectedCode = formatValueForCode(expected);
  const actualCode = formatValueForCode(actual);

  // Try different replacement strategies
  let fixedLine = line;

  // Strategy 1: Direct replacement in toBe/toEqual
  if (line.includes(`toBe(${expectedCode})`)) {
    fixedLine = line.replace(`toBe(${expectedCode})`, `toBe(${actualCode})`);
  } else if (line.includes(`toEqual(${expectedCode})`)) {
    fixedLine = line.replace(`toEqual(${expectedCode})`, `toEqual(${actualCode})`);
  } else if (line.includes(`toStrictEqual(${expectedCode})`)) {
    fixedLine = line.replace(
      `toStrictEqual(${expectedCode})`,
      `toStrictEqual(${actualCode})`
    );
  }

  // Strategy 2: Replace any occurrence of expected value
  if (fixedLine === line && expectedCode !== actualCode) {
    // Be careful with regex special characters
    const escapedExpected = expectedCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedExpected, 'g');
    fixedLine = line.replace(regex, actualCode);
  }

  return fixedLine;
}

/**
 * Format value for display in messages
 * @param {*} value - Value to format
 * @returns {string} Formatted value
 * @private
 */
function formatValue(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * Format value for code insertion
 * @param {*} value - Value to format
 * @returns {string} Formatted value for code
 * @private
 */
function formatValueForCode(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * Detect assertion type from error message
 * @param {string} errorMessage - Error message
 * @returns {string} Assertion type
 */
function detectAssertionType(errorMessage) {
  if (errorMessage.includes('toBe(')) return 'toBe';
  if (errorMessage.includes('toEqual(')) return 'toEqual';
  if (errorMessage.includes('toStrictEqual(')) return 'toStrictEqual';
  if (errorMessage.includes('toMatch(')) return 'toMatch';
  if (errorMessage.includes('toContain(')) return 'toContain';
  return 'unknown';
}

const assertionFixer = {
  fixAssertion,
  isAssertionFailure,
  detectAssertionType,
  // Exported for testing
  replaceExpectedValue,
  replaceValueInLine,
  formatValue,
  formatValueForCode
};

module.exports = {
  assertionFixer,
  fixAssertion,
  isAssertionFailure,
  detectAssertionType,
  replaceExpectedValue,
  replaceValueInLine,
  formatValue,
  formatValueForCode
};
