/**
 * Attempt 1: Direct Fix - First-pass quick fixes for common issues
 *
 * Analyzes failure type and applies the most appropriate direct fix strategy.
 */

const { logger } = require('../utils/logger');
const { assertionFixer } = require('./fix-strategies/assertion-fixer');
const { asyncFixer } = require('./fix-strategies/async-fixer');
const { mockFixer } = require('./fix-strategies/mock-fixer');
const { snapshotFixer } = require('./fix-strategies/snapshot-fixer');
const { syntaxFixer } = require('./fix-strategies/syntax-fixer');

/**
 * Attempt direct fix for a failing test
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Fix attempt result
 */
async function attemptDirectFix(failure, projectPath, config = {}) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.info('Attempt 1: Attempting direct fix', {
    testId: failure.testId,
    failureType: failure.failureType
  });

  try {
    // Determine fix type based on failure analysis
    const fixType = detectFixType(failure);

    logger.debug('Detected fix type', { testId: failure.testId, fixType });

    // Apply appropriate fix strategy
    let fixResult;

    switch (fixType) {
      case 'assertion':
        fixResult = await assertionFixer.fixAssertion(failure, projectPath);
        break;

      case 'async':
        fixResult = await asyncFixer.fixAsync(failure, projectPath);
        break;

      case 'mock':
        fixResult = await mockFixer.fixMock(failure, projectPath);
        break;

      case 'snapshot':
        fixResult = await snapshotFixer.fixSnapshot(failure, projectPath);
        break;

      case 'syntax':
        fixResult = await syntaxFixer.fixSyntax(failure, projectPath);
        break;

      default:
        // Try multiple strategies in order of likelihood
        fixResult = await tryMultipleStrategies(failure, projectPath);
        break;
    }

    // Check if fix was applied
    if (fixResult.canFix === false) {
      logger.debug('Direct fix not applicable', {
        testId: failure.testId,
        reason: fixResult.reason
      });

      return {
        type: fixType || 'unknown',
        description: `Direct fix not applicable: ${fixResult.reason}`,
        success: false
      };
    }

    logger.info('Attempt 1: Direct fix applied', {
      testId: failure.testId,
      fixType: fixResult.type,
      description: fixResult.description
    });

    return {
      type: fixResult.type,
      description: fixResult.description,
      codeChanges: fixResult.codeChanges || null,
      success: true
    };
  } catch (error) {
    logger.error('Attempt 1: Direct fix failed with error', {
      testId: failure.testId,
      error: error.message
    });

    return {
      type: 'error',
      description: `Direct fix failed: ${error.message}`,
      success: false
    };
  }
}

/**
 * Detect the type of fix needed based on failure data
 * @param {Object} failure - Test failure data
 * @returns {string} Fix type
 * @private
 */
function detectFixType(failure) {
  // Check failureType if already determined by parser
  if (failure.failureType) {
    return failure.failureType;
  }

  if (!failure.errorMessage) {
    return 'unknown';
  }

  const errorMsg = failure.errorMessage.toLowerCase();

  // Priority order: syntax > assertion > snapshot > async > mock

  // Syntax errors are highest priority
  if (
    errorMsg.includes('syntaxerror') ||
    errorMsg.includes('unexpected token') ||
    errorMsg.includes('unexpected identifier')
  ) {
    return 'syntax';
  }

  // Assertion failures
  if (
    errorMsg.includes('expect') &&
    (errorMsg.includes('tobe') ||
      errorMsg.includes('toequal') ||
      errorMsg.includes('expected'))
  ) {
    return 'assertion';
  }

  // Snapshot failures
  if (errorMsg.includes('snapshot') || errorMsg.includes('tomatchsnapshot')) {
    return 'snapshot';
  }

  // Async issues
  if (
    errorMsg.includes('timeout') ||
    errorMsg.includes('promise') ||
    errorMsg.includes('async') ||
    errorMsg.includes('await')
  ) {
    return 'async';
  }

  // Mock issues
  if (
    errorMsg.includes('mock') ||
    errorMsg.includes('spy') ||
    errorMsg.includes('stub')
  ) {
    return 'mock';
  }

  // Runtime errors might be async or assertion
  if (
    errorMsg.includes('cannot read propert') ||
    errorMsg.includes('undefined') ||
    errorMsg.includes('null')
  ) {
    // Could be async (missing await) or assertion
    return 'runtime-error';
  }

  return 'unknown';
}

/**
 * Try multiple fix strategies in order of likelihood
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 * @private
 */
async function tryMultipleStrategies(failure, projectPath) {
  logger.debug('Trying multiple fix strategies', { testId: failure.testId });

  // Define strategy order based on error type
  const strategies = [
    { name: 'assertion', fixer: assertionFixer.fixAssertion },
    { name: 'async', fixer: asyncFixer.fixAsync },
    { name: 'mock', fixer: mockFixer.fixMock },
    { name: 'snapshot', fixer: snapshotFixer.fixSnapshot },
    { name: 'syntax', fixer: syntaxFixer.fixSyntax }
  ];

  // Try each strategy
  for (const strategy of strategies) {
    try {
      logger.debug('Trying strategy', {
        testId: failure.testId,
        strategy: strategy.name
      });

      const result = await strategy.fixer(failure, projectPath);

      if (result.canFix && result.fixed) {
        logger.debug('Strategy succeeded', {
          testId: failure.testId,
          strategy: strategy.name
        });
        return result;
      }
    } catch (error) {
      logger.debug('Strategy failed', {
        testId: failure.testId,
        strategy: strategy.name,
        error: error.message
      });
      // Continue to next strategy
    }
  }

  // No strategy worked
  return {
    canFix: false,
    reason: 'No applicable fix strategy found'
  };
}

/**
 * Validate fix result
 * @param {Object} result - Fix result
 * @returns {boolean} True if valid
 */
function isValidFixResult(result) {
  if (!result || typeof result !== 'object') {
    return false;
  }

  return (
    typeof result.type === 'string' &&
    typeof result.description === 'string' &&
    typeof result.success === 'boolean'
  );
}

/**
 * Get fix strategy for a failure type
 * @param {string} failureType - Failure type
 * @returns {Function|null} Fix function or null
 */
function getFixStrategy(failureType) {
  const strategies = {
    assertion: assertionFixer.fixAssertion,
    async: asyncFixer.fixAsync,
    mock: mockFixer.fixMock,
    snapshot: snapshotFixer.fixSnapshot,
    syntax: syntaxFixer.fixSyntax
  };

  return strategies[failureType] || null;
}

module.exports = {
  attemptDirectFix,
  detectFixType,
  isValidFixResult,
  getFixStrategy,
  // Exported for testing
  tryMultipleStrategies
};
