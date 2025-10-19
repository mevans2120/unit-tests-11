/**
 * Removal Recommendations Section Builder
 *
 * Generates the section detailing tests recommended for removal
 * with detailed justification, evidence, and impact analysis.
 */

const {
  formatHeader,
  formatKeyValue,
  formatListItem,
  formatBold,
  formatParagraph
} = require('../formatters/markdown-formatter');

/**
 * Build removal recommendations section
 * @param {Object} fixSummary - Fix summary data
 * @param {Array} fixSummary.problematicTests - Array of problematic test objects
 * @returns {string} Formatted removal recommendations section
 */
function buildRemovalRecommendations(fixSummary = {}) {
  const problematicTests = fixSummary.problematicTests || [];

  let section = formatHeader('Tests Recommended for Removal', 2);
  section += '\n';

  if (problematicTests.length === 0) {
    section += 'No tests were flagged for removal - all tests provide value to the suite.\n\n';
    return section;
  }

  // Add each problematic test with detailed justification
  problematicTests.forEach((test, index) => {
    section += buildTestRemovalEntry(test);

    // Add separator between entries (except after last one)
    if (index < problematicTests.length - 1) {
      section += '---\n\n';
    }
  });

  return section;
}

/**
 * Build detailed removal entry for a single test
 * @param {Object} test - Problematic test object
 * @param {string} test.testId - Test identifier
 * @param {string} test.category - Problem category (flaky, implementation-details, duplicate)
 * @param {Array} test.evidence - Array of evidence items
 * @param {string} test.recommendation - Recommendation text
 * @param {string} test.impactIfRemoved - Impact analysis
 * @param {string} test.details - Additional details
 * @returns {string} Formatted test entry
 * @private
 */
function buildTestRemovalEntry(test) {
  const {
    testId,
    category,
    evidence = [],
    recommendation,
    impactIfRemoved,
    details
  } = test;

  let entry = '';

  // Test ID as subsection header
  entry += formatHeader(testId, 3);
  entry += '\n';

  // Reason category
  entry += formatKeyValue('Reason Category', formatCategoryDisplayName(category));
  entry += '\n';

  // Details section
  if (details) {
    entry += formatBold('Details') + ':\n';
    entry += formatParagraph(details);
  }

  // Evidence section
  if (evidence.length > 0) {
    entry += formatBold('Evidence') + ':\n';
    evidence.forEach(item => {
      entry += formatListItem(item);
    });
    entry += '\n';
  }

  // Recommendation
  if (recommendation) {
    entry += formatBold('Recommendation') + ':\n';
    entry += formatParagraph(recommendation);
  }

  // Impact analysis
  if (impactIfRemoved) {
    entry += formatBold('Impact if Removed') + ':\n';
    entry += formatParagraph(impactIfRemoved);
  }

  return entry;
}

/**
 * Get display name for problem category
 * @param {string} category - Category key
 * @returns {string} Display name
 * @private
 */
function formatCategoryDisplayName(category) {
  const displayNames = {
    flaky: 'Flaky Test',
    'implementation-details': 'Tests Implementation Details',
    'implementation-detail': 'Tests Implementation Details',
    duplicate: 'Duplicate Coverage',
    'low-value': 'Low Value Test',
    'environment-dependent': 'Environment Dependent',
    unreliable: 'Unreliable Test'
  };

  return displayNames[category] || category;
}

/**
 * Generate summary statistics for problematic tests
 * @param {Array} problematicTests - Array of problematic test objects
 * @returns {Object} Summary statistics
 */
function getRemovalSummaryStats(problematicTests) {
  const stats = {
    total: problematicTests.length,
    byCategory: {},
    byFile: {}
  };

  problematicTests.forEach(test => {
    // Count by category
    const category = test.category || 'unknown';
    stats.byCategory[category] = (stats.byCategory[category] || 0) + 1;

    // Count by file
    const file = test.testId.split('::')[0];
    stats.byFile[file] = (stats.byFile[file] || 0) + 1;
  });

  return stats;
}

/**
 * Build removal recommendations with summary
 * @param {Object} fixSummary - Fix summary data
 * @returns {string} Formatted section with summary
 */
function buildRemovalRecommendationsWithSummary(fixSummary = {}) {
  const problematicTests = fixSummary.problematicTests || [];

  let section = formatHeader('Tests Recommended for Removal', 2);
  section += '\n';

  if (problematicTests.length === 0) {
    section += 'No tests were flagged for removal - all tests provide value to the suite.\n\n';
    return section;
  }

  // Add summary
  const stats = getRemovalSummaryStats(problematicTests);
  section += formatParagraph(
    `${stats.total} test${stats.total === 1 ? ' was' : 's were'} identified as problematic and recommended for review or removal.`
  );

  // Category breakdown
  if (Object.keys(stats.byCategory).length > 0) {
    section += formatBold('By Category') + ':\n';
    Object.entries(stats.byCategory).forEach(([category, count]) => {
      section += formatListItem(
        `${formatCategoryDisplayName(category)}: ${count} test${count === 1 ? '' : 's'}`
      );
    });
    section += '\n';
  }

  section += '---\n\n';

  // Add detailed entries
  problematicTests.forEach((test, index) => {
    section += buildTestRemovalEntry(test);

    // Add separator between entries (except after last one)
    if (index < problematicTests.length - 1) {
      section += '---\n\n';
    }
  });

  return section;
}

module.exports = {
  buildRemovalRecommendations,
  buildRemovalRecommendationsWithSummary,
  getRemovalSummaryStats
};
