/**
 * Attempt 2: Deep Analysis - Analyze test purpose and categorize issues
 *
 * Performs deep analysis of the test's intent and applies categorized fixes.
 */

const { logger } = require('../utils/logger');
const { testAnalyzer } = require('./test-analyzer');
const { problematicClassifier } = require('./categorizers/problematic-classifier');

/**
 * Attempt deep analysis and targeted fix
 * @param {Object} failure - Test failure data
 * @param {Object} attemptData - Previous attempt data
 * @param {string} projectPath - Path to project root
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Fix attempt result
 */
async function attemptDeepAnalysis(failure, attemptData, projectPath, config = {}) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.info('Attempt 2: Performing deep analysis', {
    testId: failure.testId
  });

  try {
    // Analyze test purpose
    const testPurpose = await testAnalyzer.extractTestPurpose(
      failure.filePath,
      failure.testName
    );

    logger.debug('Test purpose analyzed', {
      testId: failure.testId,
      purpose: testPurpose.purpose,
      assertions: testPurpose.assertions.length
    });

    // Read related source file
    const sourceFile = await testAnalyzer.readRelatedSourceFile(
      failure.filePath
    );

    // Classify the issue
    const classification = await problematicClassifier.classifyProblematicTest(
      failure,
      attemptData,
      projectPath
    );

    logger.info('Test classified', {
      testId: failure.testId,
      category: classification.category,
      confidence: classification.confidence
    });

    // Apply targeted fix based on classification
    const fixResult = await applyTargetedFix(
      failure,
      classification,
      testPurpose,
      sourceFile,
      projectPath
    );

    return {
      type: `deep-analysis-${classification.category}`,
      description: fixResult.description,
      codeChanges: fixResult.codeChanges || null,
      success: fixResult.success || false,
      classification
    };
  } catch (error) {
    logger.error('Attempt 2: Deep analysis failed', {
      testId: failure.testId,
      error: error.message
    });

    return {
      type: 'deep-analysis-error',
      description: `Deep analysis failed: ${error.message}`,
      success: false
    };
  }
}

/**
 * Apply targeted fix based on classification
 * @param {Object} failure - Test failure data
 * @param {Object} classification - Test classification
 * @param {Object} testPurpose - Test purpose analysis
 * @param {Object} sourceFile - Related source file
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 * @private
 */
async function applyTargetedFix(
  failure,
  classification,
  testPurpose,
  sourceFile,
  projectPath
) {
  switch (classification.category) {
    case 'flaky':
      return await fixFlakyTest(failure, testPurpose, projectPath);

    case 'implementation-details':
      return await fixImplementationTest(failure, testPurpose, sourceFile, projectPath);

    case 'duplicate':
      // Duplicates should likely be removed, not fixed
      return {
        success: false,
        description: `Test appears to be duplicate: ${classification.evidence.join('; ')}`
      };

    case 'overly-specific':
      return await fixOverlySpecificTest(failure, testPurpose, projectPath);

    default:
      return {
        success: false,
        description: `No targeted fix available for category: ${classification.category}`
      };
  }
}

/**
 * Attempt to fix flaky test
 * @param {Object} failure - Test failure data
 * @param {Object} testPurpose - Test purpose
 * @param {string} projectPath - Project path
 * @returns {Promise<Object>} Fix result
 * @private
 */
async function fixFlakyTest(failure, testPurpose, projectPath) {
  logger.debug('Attempting flaky test fix', { testId: failure.testId });

  // For now, we can't reliably fix flaky tests
  // This would require adding proper wait conditions, mocking time, etc.
  return {
    success: false,
    description: 'Flaky tests require manual intervention to add proper synchronization'
  };
}

/**
 * Attempt to fix implementation details test
 * @param {Object} failure - Test failure data
 * @param {Object} testPurpose - Test purpose
 * @param {Object} sourceFile - Source file
 * @param {string} projectPath - Project path
 * @returns {Promise<Object>} Fix result
 * @private
 */
async function fixImplementationTest(failure, testPurpose, sourceFile, projectPath) {
  logger.debug('Attempting implementation test fix', {
    testId: failure.testId
  });

  // Implementation detail tests should be rewritten to test behavior
  // This is too complex for automated fixing
  return {
    success: false,
    description: 'Implementation detail tests should be rewritten to test public API'
  };
}

/**
 * Attempt to fix overly specific test
 * @param {Object} failure - Test failure data
 * @param {Object} testPurpose - Test purpose
 * @param {string} projectPath - Project path
 * @returns {Promise<Object>} Fix result
 * @private
 */
async function fixOverlySpecificTest(failure, testPurpose, projectPath) {
  logger.debug('Attempting overly-specific test fix', {
    testId: failure.testId
  });

  // Overly specific tests are difficult to fix automatically
  return {
    success: false,
    description: 'Overly specific tests require manual review and potential rewrite'
  };
}

module.exports = {
  attemptDeepAnalysis,
  // Exported for testing
  applyTargetedFix,
  fixFlakyTest,
  fixImplementationTest,
  fixOverlySpecificTest
};
