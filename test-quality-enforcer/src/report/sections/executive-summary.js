/**
 * Executive Summary Section Builder
 *
 * Generates the executive summary section of the quality report
 * with overall grade and high-level assessment.
 */

const {
  formatHeader,
  formatParagraph,
  formatKeyValue,
  formatGrade
} = require('../formatters/markdown-formatter');

/**
 * Build executive summary section
 * @param {Object} qualityReport - Quality evaluation report from orchestrator
 * @param {Object} fixSummary - Fix summary data
 * @returns {string} Formatted executive summary
 */
function buildExecutiveSummary(qualityReport, fixSummary = {}) {
  const {
    overallGrade,
    overallScore,
    overallStatus,
    dimensions,
    summary
  } = qualityReport;

  const fixedCount = fixSummary.fixedTests?.length || 0;
  const problematicCount = fixSummary.problematicTests?.length || 0;

  // Generate summary narrative
  const narrative = generateSummaryNarrative(
    overallGrade,
    overallStatus,
    dimensions,
    summary,
    fixedCount,
    problematicCount
  );

  // Build section
  let section = formatHeader('Executive Summary', 2);
  section += '\n';
  section += formatParagraph(narrative);
  section += formatKeyValue('Overall Grade', formatGrade(overallGrade));
  section += '\n';

  return section;
}

/**
 * Generate summary narrative based on quality analysis
 * @param {string} overallGrade - Overall grade (A-F)
 * @param {string} overallStatus - Overall status
 * @param {Object} dimensions - All dimension results
 * @param {Object} summary - Quality summary
 * @param {number} fixedCount - Number of tests fixed
 * @param {number} problematicCount - Number of problematic tests
 * @returns {string} Narrative text
 * @private
 */
function generateSummaryNarrative(
  overallGrade,
  overallStatus,
  dimensions,
  summary,
  fixedCount,
  problematicCount
) {
  const narrativeParts = [];

  // Overall assessment
  narrativeParts.push(getOverallAssessment(overallGrade, overallStatus));

  // Test fixing summary
  if (fixedCount > 0 || problematicCount > 0) {
    const fixingNarrative = getFixingNarrative(fixedCount, problematicCount);
    if (fixingNarrative) {
      narrativeParts.push(fixingNarrative);
    }
  }

  // Key areas for improvement
  const improvementAreas = getImprovementAreas(summary, dimensions);
  if (improvementAreas) {
    narrativeParts.push(improvementAreas);
  }

  return narrativeParts.join(' ');
}

/**
 * Get overall assessment based on grade
 * @param {string} grade - Overall grade
 * @param {string} status - Overall status
 * @returns {string} Assessment text
 * @private
 */
function getOverallAssessment(grade, status) {
  if (grade === 'A') {
    return 'The test suite demonstrates excellent overall quality with strong performance across all evaluation dimensions.';
  }

  if (grade === 'B') {
    return 'The test suite demonstrates good overall quality with strong coverage and performance.';
  }

  if (grade === 'C') {
    return 'The test suite shows fair overall quality with several areas requiring attention.';
  }

  if (grade === 'D') {
    return 'The test suite needs improvement with multiple quality issues identified.';
  }

  return 'The test suite requires significant refactoring to meet quality standards.';
}

/**
 * Get narrative about test fixing
 * @param {number} fixedCount - Tests fixed
 * @param {number} problematicCount - Problematic tests
 * @returns {string} Fixing narrative
 * @private
 */
function getFixingNarrative(fixedCount, problematicCount) {
  const parts = [];

  if (fixedCount > 0 && problematicCount > 0) {
    return `All tests are now passing after fixing ${fixedCount} test${fixedCount === 1 ? '' : 's'}, though ${problematicCount} test${problematicCount === 1 ? ' was' : 's were'} flagged as potentially problematic and recommended for review.`;
  }

  if (fixedCount > 0) {
    return `All tests are now passing after successfully fixing ${fixedCount} test${fixedCount === 1 ? '' : 's'}.`;
  }

  if (problematicCount > 0) {
    return `While all tests are now passing, ${problematicCount} test${problematicCount === 1 ? ' was' : 's were'} flagged as potentially problematic and recommended for review.`;
  }

  return '';
}

/**
 * Get key improvement areas
 * @param {Object} summary - Quality summary
 * @param {Object} dimensions - Dimension results
 * @returns {string} Improvement areas text
 * @private
 */
function getImprovementAreas(summary, dimensions) {
  const weaknesses = summary.weaknesses || [];

  if (weaknesses.length === 0) {
    return '';
  }

  // Get the weakest areas (D and F grades)
  const criticalAreas = weaknesses
    .filter(w => w.grade === 'D' || w.grade === 'F')
    .map(w => getDimensionDisplayName(w.dimension));

  // Get areas with grade C
  const fairAreas = weaknesses
    .filter(w => w.grade === 'C')
    .map(w => getDimensionDisplayName(w.dimension));

  if (criticalAreas.length > 0) {
    const areasList = formatList(criticalAreas);
    return `Critical areas requiring immediate attention: ${areasList}.`;
  }

  if (fairAreas.length > 0) {
    const areasList = formatList(fairAreas);
    return `The main areas for improvement are ${areasList}.`;
  }

  return '';
}

/**
 * Format list of areas for narrative
 * @param {string[]} areas - Area names
 * @returns {string} Formatted list
 * @private
 */
function formatList(areas) {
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
  buildExecutiveSummary
};
