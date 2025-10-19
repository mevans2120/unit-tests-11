/**
 * Problematic Classifier - Classify problematic tests
 *
 * Categorizes tests as flaky, duplicate, implementation-details, or unfixable.
 */

const { logger } = require('../../utils/logger');
const { flakyTestDetector } = require('./flaky-test-detector');
const { implementationDetector } = require('./implementation-detector');
const { duplicateDetector } = require('./duplicate-detector');

/**
 * Classify a problematic test
 * @param {Object} failure - Test failure data
 * @param {Object} attemptHistory - Previous attempt history
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Classification result
 */
async function classifyProblematicTest(failure, attemptHistory, projectPath) {
  logger.debug('Classifying problematic test', { testId: failure.testId });

  try {
    // Run all detectors in parallel
    const [flakyResult, implementationResult, duplicateResult] =
      await Promise.all([
        flakyTestDetector.detectFlakyTest(failure, attemptHistory, projectPath),
        implementationDetector.detectImplementationDetails(failure, projectPath),
        duplicateDetector.detectDuplicateCoverage(failure, projectPath)
      ]);

    // Determine primary category based on confidence
    const categories = [
      { type: 'flaky', result: flakyResult, confidence: flakyResult.confidence },
      {
        type: 'implementation-details',
        result: implementationResult,
        confidence: implementationResult.confidence
      },
      {
        type: 'duplicate',
        result: duplicateResult,
        confidence: duplicateResult.confidence
      }
    ];

    // Sort by confidence
    categories.sort((a, b) => b.confidence - a.confidence);

    // Get highest confidence category
    const primaryCategory = categories[0];

    if (primaryCategory.confidence > 0.5) {
      logger.info('Test classified', {
        testId: failure.testId,
        category: primaryCategory.type,
        confidence: primaryCategory.confidence
      });

      return {
        category: primaryCategory.type,
        confidence: primaryCategory.confidence,
        evidence: primaryCategory.result.evidence,
        recommendation: primaryCategory.result.recommendation,
        allCategories: categories.filter((c) => c.confidence > 0.3)
      };
    }

    // If no category has high confidence, mark as overly-specific
    logger.info('Test classified as overly-specific', { testId: failure.testId });

    return {
      category: 'overly-specific',
      confidence: 0.7,
      evidence: [
        'Failed all fix attempts',
        'No clear category identified',
        'Likely testing very specific implementation behavior'
      ],
      recommendation: 'Review test purpose and consider removing or rewriting',
      allCategories: categories
    };
  } catch (error) {
    logger.error('Failed to classify problematic test', {
      testId: failure.testId,
      error: error.message
    });

    return {
      category: 'unfixable',
      confidence: 1.0,
      evidence: [`Classification failed: ${error.message}`],
      recommendation: 'Manual review required',
      allCategories: []
    };
  }
}

/**
 * Generate detailed justification for removal
 * @param {Object} failure - Test failure data
 * @param {Object} classification - Classification result
 * @param {Object} attemptHistory - Attempt history
 * @returns {Object} Removal justification
 */
function generateRemovalJustification(failure, classification, attemptHistory) {
  const justification = {
    testId: failure.testId,
    category: classification.category,
    evidence: [...classification.evidence],
    recommendation: classification.recommendation,
    impactIfRemoved: assessRemovalImpact(classification)
  };

  // Add attempt history to evidence
  if (attemptHistory && attemptHistory.fixHistory) {
    justification.evidence.push(
      `Failed ${attemptHistory.attempts} fix attempt(s)`
    );

    // Add specific fix attempts
    attemptHistory.fixHistory.forEach((attempt) => {
      justification.evidence.push(
        `Attempt ${attempt.attempt}: ${attempt.description} - ${attempt.success ? 'Success' : 'Failed'}`
      );
    });
  }

  return justification;
}

/**
 * Assess impact of removing test
 * @param {Object} classification - Classification result
 * @returns {string} Impact assessment
 * @private
 */
function assessRemovalImpact(classification) {
  switch (classification.category) {
    case 'flaky':
      return 'Low impact - test is non-deterministic and unreliable';

    case 'duplicate':
      return 'No impact - coverage provided by other tests';

    case 'implementation-details':
      return 'Low impact - tests internal implementation, not behavior';

    case 'overly-specific':
      return 'Low to medium impact - tests very specific behavior that may not be critical';

    case 'unfixable':
      return 'Medium impact - requires manual review to determine criticality';

    default:
      return 'Unknown impact - manual review recommended';
  }
}

/**
 * Determine if test should be removed
 * @param {Object} classification - Classification result
 * @returns {boolean} True if should be removed
 */
function shouldRemoveTest(classification) {
  // Only recommend removal for high-confidence classifications
  if (classification.confidence < 0.6) {
    return false;
  }

  // Categories that warrant removal
  const removalCategories = ['flaky', 'duplicate', 'implementation-details'];

  return removalCategories.includes(classification.category);
}

const problematicClassifier = {
  classifyProblematicTest,
  generateRemovalJustification,
  shouldRemoveTest,
  assessRemovalImpact
};

module.exports = {
  problematicClassifier,
  classifyProblematicTest,
  generateRemovalJustification,
  shouldRemoveTest,
  assessRemovalImpact
};
