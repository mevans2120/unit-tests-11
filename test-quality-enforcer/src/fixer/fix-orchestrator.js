/**
 * Fix Orchestrator - Coordinate the 3-tier fix attempt workflow
 *
 * Manages the fix attempt loop for failing tests, delegating to
 * appropriate attempt handlers and tracking history.
 */

const { logger } = require('../utils/logger');
const { stateManager } = require('../core/state-manager');
const { testRunner } = require('./test-runner');
const { getCurrentTimestamp } = require('../utils/timestamp-utils');

// Import attempt handlers (to be created in next phases)
let attempt1Handler = null;
let attempt2Handler = null;
let attempt3Handler = null;

// Lazy load to avoid circular dependencies
function getAttempt1Handler() {
  if (!attempt1Handler) {
    attempt1Handler = require('./attempt-1-direct-fix');
  }
  return attempt1Handler;
}

function getAttempt2Handler() {
  if (!attempt2Handler) {
    attempt2Handler = require('./attempt-2-deep-analysis');
  }
  return attempt2Handler;
}

function getAttempt3Handler() {
  if (!attempt3Handler) {
    attempt3Handler = require('./attempt-3-last-resort');
  }
  return attempt3Handler;
}

/**
 * Fix all failing tests using 3-tier approach
 * @param {Array} failures - Array of test failures
 * @param {string} projectPath - Path to project root
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Fix results
 */
async function fixAllFailingTests(failures, projectPath, config = {}) {
  if (!Array.isArray(failures)) {
    throw new Error('Failures must be an array');
  }

  if (!projectPath || typeof projectPath !== 'string') {
    throw new Error('Project path must be a non-empty string');
  }

  const maxAttempts = config.maxAttemptsPerTest || 3;

  logger.info('Starting fix cycle for failing tests', {
    failureCount: failures.length,
    maxAttempts
  });

  const results = {
    fixed: [],
    problematic: [],
    inProgress: [],
    errors: []
  };

  for (const failure of failures) {
    try {
      const result = await fixSingleTest(failure, projectPath, config);

      if (result.status === 'fixed') {
        results.fixed.push(result);
      } else if (result.status === 'problematic') {
        results.problematic.push(result);
      } else {
        results.inProgress.push(result);
      }
    } catch (error) {
      logger.error('Error fixing test', {
        testId: failure.testId,
        error: error.message
      });
      results.errors.push({
        testId: failure.testId,
        error: error.message
      });
    }
  }

  logger.info('Fix cycle complete', {
    fixed: results.fixed.length,
    problematic: results.problematic.length,
    inProgress: results.inProgress.length,
    errors: results.errors.length
  });

  return results;
}

/**
 * Fix a single failing test using 3-tier approach
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Fix result
 */
async function fixSingleTest(failure, projectPath, config = {}) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  const { testId } = failure;
  const maxAttempts = config.maxAttemptsPerTest || 3;

  logger.info('Starting fix attempts for test', { testId, maxAttempts });

  // Get current attempt count from state
  const currentAttempts = stateManager.getTestAttemptCount(testId);

  // Determine which attempt to execute
  for (let attempt = currentAttempts + 1; attempt <= maxAttempts; attempt++) {
    logger.debug('Executing fix attempt', { testId, attempt });

    const attemptResult = await executeFixAttempt(
      failure,
      attempt,
      projectPath,
      config
    );

    // Update state with attempt
    await stateManager.addFixAttempt(testId, attemptResult);

    // Check if test is now fixed
    if (attemptResult.success) {
      await stateManager.markTestFixed(testId);

      logger.info('Test fixed successfully', {
        testId,
        attempt,
        fixType: attemptResult.type
      });

      return {
        testId,
        status: 'fixed',
        attempt,
        fixDescription: attemptResult.description,
        codeChanges: attemptResult.codeChanges
      };
    }

    // If last attempt and still failing, mark as problematic
    if (attempt === maxAttempts) {
      const justification = attemptResult.justification || {
        category: 'unfixable',
        evidence: ['Failed all fix attempts'],
        recommendation: 'Review manually or remove',
        impact: 'unknown'
      };

      await stateManager.markTestProblematic(testId, justification);

      logger.warn('Test marked as problematic', {
        testId,
        category: justification.category
      });

      return {
        testId,
        status: 'problematic',
        attempts: maxAttempts,
        justification
      };
    }

    // Wait a bit between attempts
    await sleep(100);
  }

  // Should not reach here, but handle edge case
  return {
    testId,
    status: 'in-progress',
    attempts: currentAttempts
  };
}

/**
 * Execute a single fix attempt
 * @param {Object} failure - Test failure data
 * @param {number} attemptNumber - Attempt number (1-3)
 * @param {string} projectPath - Path to project root
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Attempt result
 * @private
 */
async function executeFixAttempt(failure, attemptNumber, projectPath, config) {
  const startTime = Date.now();

  logger.debug('Executing fix attempt', {
    testId: failure.testId,
    attempt: attemptNumber
  });

  let fixResult;

  try {
    // Delegate to appropriate attempt handler
    switch (attemptNumber) {
      case 1:
        fixResult = await getAttempt1Handler().attemptDirectFix(
          failure,
          projectPath,
          config
        );
        break;

      case 2:
        // Get previous attempt history
        const attemptData = stateManager.getTestAttemptData(failure.testId);
        fixResult = await getAttempt2Handler().attemptDeepAnalysis(
          failure,
          attemptData,
          projectPath,
          config
        );
        break;

      case 3:
        // Get all previous attempts
        const allAttempts = stateManager.getTestAttemptData(failure.testId);
        fixResult = await getAttempt3Handler().attemptLastResort(
          failure,
          allAttempts,
          projectPath,
          config
        );
        break;

      default:
        throw new Error(`Invalid attempt number: ${attemptNumber}`);
    }

    // Verify the fix by re-running the test
    const testResult = await testRunner.executeSingleTest(
      failure.testId,
      projectPath,
      { timeout: config.testTimeout || 30000 }
    );

    const success = testResult.passed;
    const duration = Date.now() - startTime;

    logger.debug('Fix attempt complete', {
      testId: failure.testId,
      attempt: attemptNumber,
      success,
      duration
    });

    return {
      attempt: attemptNumber,
      type: fixResult.type || 'unknown',
      description: fixResult.description || 'No description',
      codeChanges: fixResult.codeChanges || null,
      success,
      errorMessage: success ? null : failure.errorMessage,
      timestamp: getCurrentTimestamp(),
      duration,
      justification: fixResult.justification || null
    };
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error('Fix attempt failed with error', {
      testId: failure.testId,
      attempt: attemptNumber,
      error: error.message
    });

    return {
      attempt: attemptNumber,
      type: 'error',
      description: `Fix attempt failed: ${error.message}`,
      codeChanges: null,
      success: false,
      errorMessage: error.message,
      timestamp: getCurrentTimestamp(),
      duration
    };
  }
}

/**
 * Check if should continue attempting fixes for a test
 * @param {string} testId - Test identifier
 * @param {number} maxAttempts - Maximum attempts allowed
 * @returns {boolean} True if should continue
 */
function shouldContinueAttempts(testId, maxAttempts = 3) {
  const attemptCount = stateManager.getTestAttemptCount(testId);
  const attemptData = stateManager.getTestAttemptData(testId);

  // Don't continue if already fixed or problematic
  if (attemptData && attemptData.status !== 'fixing') {
    return false;
  }

  // Don't continue if max attempts reached
  if (attemptCount >= maxAttempts) {
    return false;
  }

  return true;
}

/**
 * Get fix history for a test
 * @param {string} testId - Test identifier
 * @returns {Array} Fix history
 */
function getFixHistory(testId) {
  const attemptData = stateManager.getTestAttemptData(testId);

  if (!attemptData || !attemptData.fixHistory) {
    return [];
  }

  return attemptData.fixHistory;
}

/**
 * Get summary of all fix attempts
 * @returns {Object} Fix summary
 */
function getFixSummary() {
  const state = stateManager.getState();
  const testAttempts = state.testAttempts || {};

  const summary = {
    total: Object.keys(testAttempts).length,
    fixed: 0,
    problematic: 0,
    inProgress: 0,
    byAttempt: {
      1: 0,
      2: 0,
      3: 0
    }
  };

  for (const [testId, data] of Object.entries(testAttempts)) {
    switch (data.status) {
      case 'fixed':
        summary.fixed++;
        // Count which attempt succeeded
        const successfulAttempt = data.fixHistory.find((h) => h.success);
        if (successfulAttempt) {
          summary.byAttempt[successfulAttempt.attempt]++;
        }
        break;
      case 'problematic':
        summary.problematic++;
        break;
      case 'fixing':
        summary.inProgress++;
        break;
    }
  }

  return summary;
}

/**
 * Sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 * @private
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = {
  fixAllFailingTests,
  fixSingleTest,
  shouldContinueAttempts,
  getFixHistory,
  getFixSummary,
  // Exported for testing
  executeFixAttempt
};
