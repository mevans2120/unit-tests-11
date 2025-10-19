/**
 * Implementation Detail Detector - Detect tests that test internal implementation
 *
 * Identifies tests that check private methods, internal state, or
 * implementation details rather than public behavior.
 */

const { logger } = require('../../utils/logger');
const { testAnalyzer } = require('../test-analyzer');

/**
 * Detect if test tests implementation details
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Detection result
 */
async function detectImplementationDetails(failure, projectPath) {
  logger.debug('Detecting implementation details', { testId: failure.testId });

  const evidence = [];
  let isImplementationDetail = false;

  try {
    // Read source and test files
    const sourceFile = await testAnalyzer.readRelatedSourceFile(failure.filePath);
    const testPurpose = await testAnalyzer.extractTestPurpose(
      failure.filePath,
      failure.testName
    );

    // Check for private method testing
    if (testsPrivateMethods(failure, sourceFile)) {
      evidence.push('Tests private methods or internal functions');
      isImplementationDetail = true;
    }

    // Check for internal state testing
    if (testsInternalState(failure, testPurpose)) {
      evidence.push('Accesses or validates internal state');
      isImplementationDetail = true;
    }

    // Check for overly specific assertions
    if (hasOverlySpecificAssertions(failure, testPurpose)) {
      evidence.push('Contains overly specific assertions about implementation');
      isImplementationDetail = true;
    }

    // Check test name for implementation hints
    if (testNameSuggestsImplementation(failure.testName)) {
      evidence.push('Test name suggests implementation detail testing');
      isImplementationDetail = true;
    }

    return {
      isImplementationDetail,
      confidence: isImplementationDetail ? calculateConfidence(evidence) : 0,
      evidence,
      recommendation: isImplementationDetail
        ? 'Rewrite test to focus on public API and behavior'
        : null
    };
  } catch (error) {
    logger.warn('Failed to detect implementation details', {
      testId: failure.testId,
      error: error.message
    });

    return {
      isImplementationDetail: false,
      confidence: 0,
      evidence: [],
      recommendation: null
    };
  }
}

/**
 * Check if test accesses private methods
 * @param {Object} failure - Test failure data
 * @param {Object} sourceFile - Source file data
 * @returns {boolean} True if tests private methods
 * @private
 */
function testsPrivateMethods(failure, sourceFile) {
  if (!sourceFile) return false;

  const errorMsg = failure.errorMessage || '';
  const stackTrace = failure.stackTrace || '';
  const combined = errorMsg + stackTrace;

  // Look for private method patterns
  const privatePatterns = [
    /_\w+/,          // _privateMethod
    /#\w+/,          // #privateField (new JS syntax)
    /\.__\w+/,       // .__privateMethod
    /\.internal/,    // .internalMethod
    /\.private/      // .privateMethod
  ];

  return privatePatterns.some((pattern) => pattern.test(combined));
}

/**
 * Check if test validates internal state
 * @param {Object} failure - Test failure data
 * @param {Object} testPurpose - Test purpose analysis
 * @returns {boolean} True if tests internal state
 * @private
 */
function testsInternalState(failure, testPurpose) {
  const errorMsg = (failure.errorMessage || '').toLowerCase();

  // Look for internal state access patterns
  const statePatterns = [
    'state',
    'internal',
    'private',
    'cache',
    '_data',
    'store'
  ];

  return statePatterns.some((pattern) => errorMsg.includes(pattern));
}

/**
 * Check for overly specific assertions
 * @param {Object} failure - Test failure data
 * @param {Object} testPurpose - Test purpose analysis
 * @returns {boolean} True if has overly specific assertions
 * @private
 */
function hasOverlySpecificAssertions(failure, testPurpose) {
  const errorMsg = failure.errorMessage || '';

  // Look for implementation-specific assertions
  const specificPatterns = [
    /expect\([^)]+\)\s*\.toHaveBeenCalledWith\(/,  // Mock call verification
    /expect\([^)]+\)\s*\.toHaveBeenCalledTimes\(/, // Call count verification
    /expect\([^)]+\)\.calls\./,                     // Spy call inspection
  ];

  return specificPatterns.some((pattern) => pattern.test(errorMsg));
}

/**
 * Check if test name suggests implementation testing
 * @param {string} testName - Test name
 * @returns {boolean} True if suggests implementation
 * @private
 */
function testNameSuggestsImplementation(testName) {
  const name = testName.toLowerCase();

  const implementationHints = [
    'internal',
    'private',
    'helper',
    'utility',
    'cache',
    'store',
    'state',
    'should call',
    'calls',
    'invokes'
  ];

  return implementationHints.some((hint) => name.includes(hint));
}

/**
 * Calculate confidence level
 * @param {Array} evidence - Evidence array
 * @returns {number} Confidence (0-1)
 * @private
 */
function calculateConfidence(evidence) {
  return Math.min(evidence.length * 0.3, 1.0);
}

const implementationDetector = {
  detectImplementationDetails,
  testsPrivateMethods,
  testsInternalState,
  hasOverlySpecificAssertions,
  testNameSuggestsImplementation,
  calculateConfidence
};

module.exports = {
  implementationDetector,
  detectImplementationDetails,
  testsPrivateMethods,
  testsInternalState,
  hasOverlySpecificAssertions,
  testNameSuggestsImplementation,
  calculateConfidence
};
