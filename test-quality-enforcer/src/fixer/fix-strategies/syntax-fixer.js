/**
 * Syntax Fixer - Fix common syntax errors in tests
 *
 * Detects and fixes obvious syntax issues like missing semicolons,
 * unbalanced braces, etc.
 */

const { logger } = require('../../utils/logger');
const { readFile, writeFile, backupFile } = require('../../utils/file-utils');

/**
 * Fix syntax errors in a test
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 */
async function fixSyntax(failure, projectPath) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.debug('Attempting syntax fix', {
    testId: failure.testId,
    errorMessage: failure.errorMessage
  });

  try {
    // Check if this is a syntax error
    if (!isSyntaxError(failure)) {
      return {
        canFix: false,
        reason: 'Not a syntax error'
      };
    }

    // Backup the test file
    const backupPath = await backupFile(failure.filePath);

    // Read test file
    const testCode = await readFile(failure.filePath);

    // Apply syntax fixes
    const fixedCode = applySyntaxFixes(testCode, failure.errorMessage);

    if (fixedCode === testCode) {
      return {
        canFix: false,
        reason: 'Could not identify syntax fix'
      };
    }

    // Write fixed code
    await writeFile(failure.filePath, fixedCode);

    logger.info('Syntax error fixed', {
      testId: failure.testId
    });

    return {
      canFix: true,
      fixed: true,
      type: 'syntax',
      description: 'Fixed syntax error',
      codeChanges: {
        file: failure.filePath,
        oldCode: testCode,
        newCode: fixedCode,
        backupPath
      }
    };
  } catch (error) {
    logger.error('Failed to fix syntax error', {
      testId: failure.testId,
      error: error.message
    });
    throw error;
  }
}

/**
 * Check if failure is a syntax error
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if syntax error
 * @private
 */
function isSyntaxError(failure) {
  if (!failure.errorMessage) {
    return false;
  }

  const errorMsg = failure.errorMessage.toLowerCase();

  return (
    errorMsg.includes('syntaxerror') ||
    errorMsg.includes('unexpected token') ||
    errorMsg.includes('unexpected identifier') ||
    errorMsg.includes('missing )') ||
    errorMsg.includes('missing }') ||
    errorMsg.includes('unexpected end of input')
  );
}

/**
 * Apply syntax fixes to code
 * @param {string} code - Code to fix
 * @param {string} errorMessage - Error message
 * @returns {string} Fixed code
 * @private
 */
function applySyntaxFixes(code, errorMessage) {
  let fixedCode = code;

  // Fix missing semicolons (if error mentions it)
  if (errorMessage.includes('semicolon')) {
    fixedCode = addMissingSemicolons(fixedCode);
  }

  // Fix unbalanced parentheses
  if (errorMessage.includes('missing )')) {
    fixedCode = balanceParentheses(fixedCode);
  }

  // Fix unbalanced braces
  if (errorMessage.includes('missing }')) {
    fixedCode = balanceBraces(fixedCode);
  }

  // Fix common typos
  fixedCode = fixCommonTypos(fixedCode);

  return fixedCode;
}

/**
 * Add missing semicolons
 * @param {string} code - Code to fix
 * @returns {string} Fixed code
 * @private
 */
function addMissingSemicolons(code) {
  const lines = code.split('\n');
  const fixedLines = lines.map((line) => {
    const trimmed = line.trim();

    // Skip empty lines, comments, and lines that already end with semicolon
    if (
      !trimmed ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.endsWith(';') ||
      trimmed.endsWith('{') ||
      trimmed.endsWith('}') ||
      trimmed.endsWith(',')
    ) {
      return line;
    }

    // Add semicolon to statement lines
    if (
      trimmed.startsWith('const ') ||
      trimmed.startsWith('let ') ||
      trimmed.startsWith('var ') ||
      trimmed.startsWith('return ')
    ) {
      return line + ';';
    }

    return line;
  });

  return fixedLines.join('\n');
}

/**
 * Balance parentheses in code
 * @param {string} code - Code to fix
 * @returns {string} Fixed code
 * @private
 */
function balanceParentheses(code) {
  let openCount = (code.match(/\(/g) || []).length;
  let closeCount = (code.match(/\)/g) || []).length;

  // Add missing closing parentheses at the end
  if (openCount > closeCount) {
    const missing = openCount - closeCount;
    code += ')'.repeat(missing);
  }

  return code;
}

/**
 * Balance braces in code
 * @param {string} code - Code to fix
 * @returns {string} Fixed code
 * @private
 */
function balanceBraces(code) {
  let openCount = (code.match(/\{/g) || []).length;
  let closeCount = (code.match(/\}/g) || []).length;

  // Add missing closing braces at the end
  if (openCount > closeCount) {
    const missing = openCount - closeCount;
    code += '}'.repeat(missing);
  }

  return code;
}

/**
 * Fix common typos in code
 * @param {string} code - Code to fix
 * @returns {string} Fixed code
 * @private
 */
function fixCommonTypos(code) {
  let fixedCode = code;

  // Fix common test framework typos
  const typoMap = {
    'descrbe': 'describe',
    'discribe': 'describe',
    'tets': 'test',
    'tset': 'test',
    'exepct': 'expect',
    'expct': 'expect',
    'expet': 'expect'
  };

  for (const [typo, correct] of Object.entries(typoMap)) {
    const regex = new RegExp(`\\b${typo}\\b`, 'g');
    fixedCode = fixedCode.replace(regex, correct);
  }

  return fixedCode;
}

const syntaxFixer = {
  fixSyntax,
  isSyntaxError,
  applySyntaxFixes,
  addMissingSemicolons,
  balanceParentheses,
  balanceBraces,
  fixCommonTypos
};

module.exports = {
  syntaxFixer,
  fixSyntax,
  isSyntaxError,
  applySyntaxFixes,
  addMissingSemicolons,
  balanceParentheses,
  balanceBraces,
  fixCommonTypos
};
