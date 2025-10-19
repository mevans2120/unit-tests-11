/**
 * Duplicate Detector - Detect tests with redundant coverage
 *
 * Identifies tests that cover the same behavior as other tests.
 */

const { logger } = require('../../utils/logger');
const { testAnalyzer } = require('../test-analyzer');

/**
 * Detect if test has duplicate coverage
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Detection result
 */
async function detectDuplicateCoverage(failure, projectPath) {
  logger.debug('Detecting duplicate coverage', { testId: failure.testId });

  const evidence = [];
  let isDuplicate = false;
  let duplicateOf = [];

  try {
    // Get all tests from the same file
    const allTests = await testAnalyzer.extractAllTests(failure.filePath);

    // Analyze similarity with other tests
    const similarTests = findSimilarTests(failure, allTests);

    if (similarTests.length > 0) {
      evidence.push(
        `Found ${similarTests.length} similar test(s) with overlapping coverage`
      );
      duplicateOf = similarTests;
      isDuplicate = true;
    }

    // Check for similar test names
    const similarNames = findSimilarTestNames(failure.testName, allTests);
    if (similarNames.length > 0) {
      evidence.push(
        `Test name similar to: ${similarNames.map((t) => t.name).join(', ')}`
      );
      isDuplicate = true;
    }

    return {
      isDuplicate,
      confidence: isDuplicate ? calculateConfidence(evidence) : 0,
      evidence,
      duplicateOf,
      recommendation: isDuplicate
        ? `Consider removing - coverage provided by: ${duplicateOf.map((t) => t.name).join(', ')}`
        : null
    };
  } catch (error) {
    logger.warn('Failed to detect duplicate coverage', {
      testId: failure.testId,
      error: error.message
    });

    return {
      isDuplicate: false,
      confidence: 0,
      evidence: [],
      duplicateOf: [],
      recommendation: null
    };
  }
}

/**
 * Find tests with similar behavior
 * @param {Object} failure - Test failure data
 * @param {Array} allTests - All tests from file
 * @returns {Array} Similar tests
 * @private
 */
function findSimilarTests(failure, allTests) {
  const similar = [];
  const failureNameWords = tokenizeTestName(failure.testName);

  for (const test of allTests) {
    if (test.name === failure.testName) {
      continue; // Skip self
    }

    const testWords = tokenizeTestName(test.name);
    const similarity = calculateSimilarity(failureNameWords, testWords);

    if (similarity > 0.6) {
      similar.push({
        name: test.name,
        similarity
      });
    }
  }

  return similar;
}

/**
 * Find tests with similar names
 * @param {string} testName - Test name
 * @param {Array} allTests - All tests
 * @returns {Array} Tests with similar names
 * @private
 */
function findSimilarTestNames(testName, allTests) {
  const similar = [];
  const nameWords = tokenizeTestName(testName);

  for (const test of allTests) {
    if (test.name === testName) {
      continue;
    }

    const testWords = tokenizeTestName(test.name);
    const commonWords = nameWords.filter((word) => testWords.includes(word));

    // If more than 50% of words are common, consider similar
    if (commonWords.length / nameWords.length > 0.5) {
      similar.push(test);
    }
  }

  return similar;
}

/**
 * Tokenize test name into words
 * @param {string} name - Test name
 * @returns {Array} Array of words
 * @private
 */
function tokenizeTestName(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2); // Filter out small words
}

/**
 * Calculate similarity between two sets of words
 * @param {Array} words1 - First set of words
 * @param {Array} words2 - Second set of words
 * @returns {number} Similarity score (0-1)
 * @private
 */
function calculateSimilarity(words1, words2) {
  const common = words1.filter((word) => words2.includes(word));
  const union = new Set([...words1, ...words2]);

  return common.length / union.size;
}

/**
 * Calculate confidence level
 * @param {Array} evidence - Evidence array
 * @returns {number} Confidence (0-1)
 * @private
 */
function calculateConfidence(evidence) {
  return Math.min(evidence.length * 0.4, 1.0);
}

const duplicateDetector = {
  detectDuplicateCoverage,
  findSimilarTests,
  findSimilarTestNames,
  tokenizeTestName,
  calculateSimilarity,
  calculateConfidence
};

module.exports = {
  duplicateDetector,
  detectDuplicateCoverage,
  findSimilarTests,
  findSimilarTestNames,
  tokenizeTestName,
  calculateSimilarity,
  calculateConfidence
};
