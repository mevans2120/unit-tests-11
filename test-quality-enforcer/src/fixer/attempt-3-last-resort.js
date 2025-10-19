/**
 * Attempt 3: Last Resort - Final fix attempt or flag for removal
 *
 * Makes aggressive final fix attempts or flags the test as problematic
 * with detailed removal justification.
 */

const { logger } = require('../utils/logger');
const { problematicClassifier } = require('./categorizers/problematic-classifier');

/**
 * Attempt last resort fix or flag as problematic
 * @param {Object} failure - Test failure data
 * @param {Object} allAttempts - All previous attempt data
 * @param {string} projectPath - Path to project root
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Fix attempt result
 */
async function attemptLastResort(failure, allAttempts, projectPath, config = {}) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.info('Attempt 3: Last resort fix or flag', {
    testId: failure.testId,
    previousAttempts: allAttempts ? allAttempts.attempts : 0
  });

  try {
    // Classify the test as problematic
    const classification = await problematicClassifier.classifyProblematicTest(
      failure,
      allAttempts,
      projectPath
    );

    logger.info('Final classification', {
      testId: failure.testId,
      category: classification.category,
      confidence: classification.confidence
    });

    // Determine if we should attempt one last fix or flag for removal
    const shouldAttemptFinalFix =
      classification.category === 'overly-specific' &&
      classification.confidence < 0.8;

    if (shouldAttemptFinalFix) {
      // Try one last aggressive fix
      const finalFix = await makeFinalFix(failure, classification, projectPath);

      if (finalFix.success) {
        return {
          type: 'last-resort-fix',
          description: finalFix.description,
          codeChanges: finalFix.codeChanges,
          success: true
        };
      }
    }

    // Flag as problematic with detailed justification
    const justification = problematicClassifier.generateRemovalJustification(
      failure,
      classification,
      allAttempts
    );

    logger.warn('Test flagged as problematic', {
      testId: failure.testId,
      category: justification.category,
      evidenceCount: justification.evidence.length
    });

    return {
      type: 'flagged-problematic',
      description: `Test flagged for removal: ${justification.category}`,
      success: false,
      justification
    };
  } catch (error) {
    logger.error('Attempt 3: Last resort failed', {
      testId: failure.testId,
      error: error.message
    });

    // Still flag as problematic even if classification fails
    return {
      type: 'flagged-problematic',
      description: 'Test could not be fixed after 3 attempts',
      success: false,
      justification: {
        testId: failure.testId,
        category: 'unfixable',
        evidence: [
          'Failed all 3 fix attempts',
          `Classification error: ${error.message}`
        ],
        recommendation: 'Manual review required',
        impactIfRemoved: 'Unknown - requires manual assessment'
      }
    };
  }
}

/**
 * Make final aggressive fix attempt
 * @param {Object} failure - Test failure data
 * @param {Object} classification - Test classification
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 * @private
 */
async function makeFinalFix(failure, classification, projectPath) {
  logger.debug('Attempting final aggressive fix', {
    testId: failure.testId,
    category: classification.category
  });

  // For now, we don't have aggressive fix strategies
  // This is a placeholder for potential future strategies like:
  // - Commenting out the test
  // - Adding .skip to the test
  // - Wrapping in try-catch
  // - etc.

  return {
    success: false,
    description: 'No aggressive fix strategies available'
  };
}

/**
 * Assess if test should be kept or removed
 * @param {Object} justification - Removal justification
 * @returns {Object} Assessment result
 */
function assessTestFate(justification) {
  const shouldRemove = problematicClassifier.shouldRemoveTest({
    category: justification.category,
    confidence: 1.0 // We're at attempt 3, so we're confident
  });

  return {
    shouldRemove,
    priority: calculateRemovalPriority(justification),
    justification
  };
}

/**
 * Calculate removal priority
 * @param {Object} justification - Removal justification
 * @returns {string} Priority (high, medium, low)
 * @private
 */
function calculateRemovalPriority(justification) {
  switch (justification.category) {
    case 'flaky':
      return 'high'; // Flaky tests are unreliable

    case 'duplicate':
      return 'high'; // Duplicates add no value

    case 'implementation-details':
      return 'medium'; // May need refactoring, not just removal

    case 'overly-specific':
      return 'medium'; // May be testing valid edge cases

    case 'unfixable':
      return 'low'; // Needs manual review first

    default:
      return 'low';
  }
}

/**
 * Generate comprehensive evidence report
 * @param {Object} failure - Test failure data
 * @param {Object} allAttempts - All attempt data
 * @param {Object} classification - Classification
 * @returns {Object} Evidence report
 */
function generateEvidenceReport(failure, allAttempts, classification) {
  const report = {
    testId: failure.testId,
    failureType: failure.failureType,
    category: classification.category,
    confidence: classification.confidence,
    attempts: [],
    timeline: [],
    evidence: [...classification.evidence]
  };

  // Add attempt history
  if (allAttempts && allAttempts.fixHistory) {
    report.attempts = allAttempts.fixHistory.map((attempt) => ({
      number: attempt.attempt,
      type: attempt.type,
      description: attempt.description,
      success: attempt.success,
      timestamp: attempt.timestamp,
      duration: attempt.duration
    }));

    // Build timeline
    report.timeline = [
      {
        event: 'First failure detected',
        timestamp: allAttempts.firstAttemptTime
      },
      ...allAttempts.fixHistory.map((attempt) => ({
        event: `Attempt ${attempt.attempt}: ${attempt.type}`,
        timestamp: attempt.timestamp,
        result: attempt.success ? 'success' : 'failed'
      })),
      {
        event: 'Flagged as problematic',
        timestamp: allAttempts.lastAttemptTime
      }
    ];
  }

  return report;
}

module.exports = {
  attemptLastResort,
  assessTestFate,
  generateEvidenceReport,
  // Exported for testing
  makeFinalFix,
  calculateRemovalPriority
};
