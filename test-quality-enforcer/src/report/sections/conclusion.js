/**
 * Conclusion Section Builder
 *
 * Generates the conclusion section with summary and next steps.
 */

const {
  formatHeader,
  formatParagraph,
  formatListItem,
  formatBold
} = require('../formatters/markdown-formatter');

/**
 * Build conclusion section
 * @param {Object} qualityReport - Quality evaluation report
 * @param {Object} fixSummary - Fix summary data
 * @returns {string} Formatted conclusion section
 */
function buildConclusion(qualityReport, fixSummary = {}) {
  const {
    overallGrade,
    overallStatus,
    summary
  } = qualityReport;

  let section = formatHeader('Conclusion', 2);
  section += '\n';

  // Summary paragraph
  const summaryText = generateConclusionSummary(
    overallGrade,
    overallStatus,
    summary,
    fixSummary
  );
  section += formatParagraph(summaryText);

  // Next steps
  const nextSteps = generateNextSteps(overallGrade, summary, fixSummary);
  if (nextSteps.length > 0) {
    section += formatBold('Next Steps') + ':\n';
    nextSteps.forEach(step => {
      section += formatListItem(step);
    });
    section += '\n';
  }

  return section;
}

/**
 * Generate conclusion summary text
 * @param {string} overallGrade - Overall grade
 * @param {string} overallStatus - Overall status
 * @param {Object} summary - Quality summary
 * @param {Object} fixSummary - Fix summary
 * @returns {string} Summary text
 * @private
 */
function generateConclusionSummary(overallGrade, overallStatus, summary, fixSummary) {
  const fixedCount = fixSummary.fixedTests?.length || 0;
  const problematicCount = fixSummary.problematicTests?.length || 0;

  let text = '';

  // Overall assessment
  if (overallGrade === 'A') {
    text = 'The test suite is in excellent condition with strong quality across all dimensions. ';
  } else if (overallGrade === 'B') {
    text = 'The test suite demonstrates good overall quality with a few areas for improvement. ';
  } else if (overallGrade === 'C') {
    text = 'The test suite shows fair quality but requires attention in several areas to meet best practices. ';
  } else if (overallGrade === 'D') {
    text = 'The test suite needs significant improvement to meet quality standards. ';
  } else {
    text = 'The test suite requires major refactoring to achieve acceptable quality levels. ';
  }

  // Fix summary
  if (fixedCount > 0) {
    text += `${fixedCount} test${fixedCount === 1 ? ' was' : 's were'} successfully fixed during this evaluation. `;
  }

  if (problematicCount > 0) {
    text += `${problematicCount} test${problematicCount === 1 ? ' has' : 's have'} been flagged for review or removal. `;
  }

  // Key strengths
  const strengths = summary.strengths || [];
  if (strengths.length > 0 && overallGrade !== 'F') {
    const strengthAreas = strengths.map(s => getDimensionDisplayName(s.dimension));
    text += `Key strengths include ${formatAreasList(strengthAreas)}. `;
  }

  // Key weaknesses
  const weaknesses = summary.weaknesses || [];
  if (weaknesses.length > 0) {
    const weaknessAreas = weaknesses.map(w => getDimensionDisplayName(w.dimension));
    text += `Priority areas for improvement are ${formatAreasList(weaknessAreas)}.`;
  } else if (overallGrade === 'A' || overallGrade === 'B') {
    text += 'Continue maintaining the current quality standards.';
  }

  return text;
}

/**
 * Generate next steps recommendations
 * @param {string} overallGrade - Overall grade
 * @param {Object} summary - Quality summary
 * @param {Object} fixSummary - Fix summary
 * @returns {string[]} Next steps
 * @private
 */
function generateNextSteps(overallGrade, summary, fixSummary) {
  const steps = [];
  const problematicCount = fixSummary.problematicTests?.length || 0;

  // Review problematic tests
  if (problematicCount > 0) {
    steps.push(`Review the ${problematicCount} test${problematicCount === 1 ? '' : 's'} flagged for removal and make decisions about their future`);
  }

  // Address critical issues
  if (summary.criticalIssues > 0) {
    steps.push(`Address ${summary.criticalIssues} critical issue${summary.criticalIssues === 1 ? '' : 's'} identified in the quality analysis`);
  }

  // Grade-specific recommendations
  if (overallGrade === 'A') {
    steps.push('Maintain current quality standards by running this analysis regularly');
    steps.push('Consider this test suite as a model for other projects');
  } else if (overallGrade === 'B') {
    steps.push('Focus on the action items listed above to achieve an A grade');
    steps.push('Schedule a follow-up quality check in 2-4 weeks');
  } else if (overallGrade === 'C' || overallGrade === 'D') {
    steps.push('Prioritize high-priority action items for immediate implementation');
    steps.push('Allocate dedicated time for test suite refactoring');
    steps.push('Re-run quality analysis after addressing critical issues');
  } else {
    steps.push('Consider a comprehensive test suite rewrite following best practices');
    steps.push('Invest in team training on testing best practices');
  }

  // Weakness-specific recommendations
  const weaknesses = summary.weaknesses || [];
  weaknesses.forEach(weakness => {
    const step = getWeaknessNextStep(weakness.dimension);
    if (step && !steps.includes(step)) {
      steps.push(step);
    }
  });

  // Limit to top 5 next steps
  return steps.slice(0, 5);
}

/**
 * Get next step recommendation for specific weakness
 * @param {string} dimension - Dimension with weakness
 * @returns {string} Next step recommendation
 * @private
 */
function getWeaknessNextStep(dimension) {
  const steps = {
    coverage: 'Run tests with coverage reporting and add tests for uncovered code paths',
    independence: 'Refactor tests to eliminate shared state and order dependencies',
    assertion: 'Replace generic assertions with specific, meaningful assertions',
    edgeCase: 'Add comprehensive edge case tests for boundary values and error conditions',
    maintainability: 'Refactor long tests and extract common test utilities',
    performance: 'Optimize slow tests and consider parallelization'
  };

  return steps[dimension] || null;
}

/**
 * Format list of areas for narrative text
 * @param {string[]} areas - Area names
 * @returns {string} Formatted list
 * @private
 */
function formatAreasList(areas) {
  if (areas.length === 0) return '';
  if (areas.length === 1) return areas[0];
  if (areas.length === 2) return `${areas[0]} and ${areas[1]}`;

  const lastArea = areas[areas.length - 1];
  const otherAreas = areas.slice(0, -1);
  return `${otherAreas.join(', ')}, and ${lastArea}`;
}

/**
 * Get display name for dimension
 * @param {string} dimension - Dimension key
 * @returns {string} Display name
 * @private
 */
function getDimensionDisplayName(dimension) {
  const displayNames = {
    coverage: 'code coverage',
    performance: 'performance',
    assertion: 'assertion quality',
    'edge-case': 'edge case coverage',
    edgeCase: 'edge case coverage',
    independence: 'test independence',
    maintainability: 'test maintainability'
  };

  return displayNames[dimension] || dimension;
}

module.exports = {
  buildConclusion
};
