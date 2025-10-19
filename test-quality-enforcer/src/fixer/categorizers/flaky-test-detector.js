/**
 * Flaky Test Detector - Detect tests with non-deterministic behavior
 *
 * Identifies tests that fail intermittently due to timing, randomness,
 * or external dependencies.
 */

const { logger } = require('../../utils/logger');
const { testRunner } = require('../test-runner');

/**
 * Detect if a test is flaky
 * @param {Object} failure - Test failure data
 * @param {Object} attemptHistory - Previous attempt history
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Detection result
 */
async function detectFlakyTest(failure, attemptHistory, projectPath) {
  logger.debug('Detecting flaky test', { testId: failure.testId });

  const evidence = [];
  let isFlaky = false;

  // Check for timing-related keywords
  if (hasTimingKeywords(failure)) {
    evidence.push('Contains timing-related code (setTimeout, setInterval, Date.now)');
    isFlaky = true;
  }

  // Check for randomness
  if (hasRandomness(failure)) {
    evidence.push('Uses random values (Math.random, uuid generation)');
    isFlaky = true;
  }

  // Run test multiple times to check consistency
  const consistencyCheck = await checkConsistency(failure, projectPath);
  if (!consistencyCheck.consistent) {
    evidence.push(`Inconsistent results: ${consistencyCheck.passCount}/${consistencyCheck.totalRuns} runs passed`);
    isFlaky = true;
  }

  // Check for external dependencies
  if (hasExternalDependencies(failure)) {
    evidence.push('Depends on external resources (fetch, HTTP, database)');
    isFlaky = true;
  }

  return {
    isFlaky,
    confidence: isFlaky ? calculateConfidence(evidence) : 0,
    evidence,
    recommendation: isFlaky
      ? 'Consider using mocks or adding proper wait conditions'
      : null
  };
}

/**
 * Check for timing-related keywords in test
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if has timing keywords
 * @private
 */
function hasTimingKeywords(failure) {
  const code = failure.errorMessage + (failure.stackTrace || '');
  const keywords = [
    'setTimeout',
    'setInterval',
    'Date.now',
    'new Date',
    'sleep',
    'wait',
    'delay'
  ];

  return keywords.some((keyword) => code.includes(keyword));
}

/**
 * Check for randomness in test
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if has randomness
 * @private
 */
function hasRandomness(failure) {
  const code = failure.errorMessage + (failure.stackTrace || '');
  const keywords = ['Math.random', 'uuid', 'guid', 'random'];

  return keywords.some((keyword) => code.includes(keyword));
}

/**
 * Check for external dependencies
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if has external dependencies
 * @private
 */
function hasExternalDependencies(failure) {
  const code = failure.errorMessage + (failure.stackTrace || '');
  const keywords = [
    'fetch',
    'axios',
    'http',
    'request',
    'database',
    'db.',
    'mongo',
    'postgres',
    'redis'
  ];

  return keywords.some((keyword) => code.toLowerCase().includes(keyword));
}

/**
 * Run test multiple times to check consistency
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Consistency check result
 * @private
 */
async function checkConsistency(failure, projectPath) {
  const runs = 3;
  let passCount = 0;

  logger.debug('Running consistency check', {
    testId: failure.testId,
    runs
  });

  for (let i = 0; i < runs; i++) {
    try {
      const result = await testRunner.executeSingleTest(
        failure.testId,
        projectPath,
        { timeout: 10000 }
      );

      if (result.passed) {
        passCount++;
      }
    } catch (error) {
      logger.debug('Consistency check run failed', { run: i + 1, error: error.message });
    }
  }

  return {
    consistent: passCount === 0 || passCount === runs,
    passCount,
    totalRuns: runs
  };
}

/**
 * Calculate confidence level
 * @param {Array} evidence - Evidence array
 * @returns {number} Confidence (0-1)
 * @private
 */
function calculateConfidence(evidence) {
  // More evidence = higher confidence
  return Math.min(evidence.length * 0.25, 1.0);
}

const flakyTestDetector = {
  detectFlakyTest,
  hasTimingKeywords,
  hasRandomness,
  hasExternalDependencies,
  checkConsistency,
  calculateConfidence
};

module.exports = {
  flakyTestDetector,
  detectFlakyTest,
  hasTimingKeywords,
  hasRandomness,
  hasExternalDependencies,
  checkConsistency,
  calculateConfidence
};
