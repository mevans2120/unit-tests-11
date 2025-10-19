/**
 * Quality Orchestrator - Coordinate all quality evaluations
 *
 * Runs all 6 quality evaluators in parallel, aggregates results,
 * and calculates overall quality grade.
 */

const { evaluateCoverage } = require('./evaluators/coverage-evaluator');
const { evaluatePerformance } = require('./evaluators/performance-evaluator');
const { evaluateAssertionQuality } = require('./evaluators/assertion-evaluator');
const { evaluateEdgeCaseCoverage } = require('./evaluators/edge-case-evaluator');
const { evaluateIndependence } = require('./evaluators/independence-evaluator');
const { evaluateMaintainability } = require('./evaluators/maintainability-evaluator');
const { calculateOverallGrade } = require('./grading/grader');
const { logger } = require('../utils/logger');
const { getCurrentTimestamp } = require('../utils/timestamp-utils');

/**
 * Run all quality evaluations
 * @param {string} projectPath - Project root path
 * @param {Object} config - Plugin configuration
 * @param {Object} testResults - Optional test results from last run
 * @returns {Promise<Object>} Complete quality evaluation
 */
async function evaluateQuality(projectPath, config, testResults = null) {
  logger.info('Starting quality evaluation', { projectPath });

  const startTime = Date.now();

  try {
    // Run all evaluators in parallel for better performance
    const [
      coverageResult,
      performanceResult,
      assertionResult,
      edgeCaseResult,
      independenceResult,
      maintainabilityResult
    ] = await Promise.all([
      evaluateCoverage(projectPath, config).catch(error => ({
        dimension: 'coverage',
        grade: 'F',
        status: 'needs-improvement',
        error: error.message,
        score: 0
      })),
      evaluatePerformance(testResults, config).catch(error => ({
        dimension: 'performance',
        grade: 'F',
        status: 'needs-improvement',
        error: error.message,
        score: 0
      })),
      evaluateAssertionQuality(projectPath, config).catch(error => ({
        dimension: 'assertion',
        grade: 'F',
        status: 'needs-improvement',
        error: error.message,
        score: 0
      })),
      evaluateEdgeCaseCoverage(projectPath, config).catch(error => ({
        dimension: 'edge-case',
        grade: 'F',
        status: 'needs-improvement',
        error: error.message,
        score: 0
      })),
      evaluateIndependence(projectPath, config, testResults).catch(error => ({
        dimension: 'independence',
        grade: 'F',
        status: 'needs-improvement',
        error: error.message,
        score: 0
      })),
      evaluateMaintainability(projectPath, config).catch(error => ({
        dimension: 'maintainability',
        grade: 'F',
        status: 'needs-improvement',
        error: error.message,
        score: 0
      }))
    ]);

    // Calculate overall grade
    const overallGrade = calculateOverallGrade({
      coverage: coverageResult.grade,
      performance: performanceResult.grade,
      assertion: assertionResult.grade,
      edgeCase: edgeCaseResult.grade,
      independence: independenceResult.grade,
      maintainability: maintainabilityResult.grade
    });

    // Aggregate all results
    const qualityReport = {
      timestamp: getCurrentTimestamp(),
      projectPath,
      overallGrade: overallGrade.grade,
      overallScore: overallGrade.score,
      overallStatus: getOverallStatus(overallGrade.grade),
      dimensions: {
        coverage: coverageResult,
        performance: performanceResult,
        assertion: assertionResult,
        edgeCase: edgeCaseResult,
        independence: independenceResult,
        maintainability: maintainabilityResult
      },
      summary: generateSummary({
        coverage: coverageResult,
        performance: performanceResult,
        assertion: assertionResult,
        edgeCase: edgeCaseResult,
        independence: independenceResult,
        maintainability: maintainabilityResult
      }),
      evaluationTime: Date.now() - startTime
    };

    logger.info('Quality evaluation complete', {
      overallGrade: qualityReport.overallGrade,
      overallScore: qualityReport.overallScore,
      duration: qualityReport.evaluationTime
    });

    return qualityReport;
  } catch (error) {
    logger.error('Quality evaluation failed', { error: error.message });
    throw new Error(`Quality evaluation failed: ${error.message}`);
  }
}

/**
 * Get overall status description from grade
 * @param {string} grade - Overall grade
 * @returns {string} Status description
 * @private
 */
function getOverallStatus(grade) {
  const statusMap = {
    A: 'excellent',
    B: 'good',
    C: 'fair',
    D: 'needs-improvement',
    F: 'needs-improvement'
  };
  return statusMap[grade] || 'unknown';
}

/**
 * Generate quality summary
 * @param {Object} dimensions - All dimension results
 * @returns {Object} Summary statistics
 * @private
 */
function generateSummary(dimensions) {
  const summary = {
    totalIssues: 0,
    criticalIssues: 0,
    mediumIssues: 0,
    lowIssues: 0,
    totalRecommendations: 0,
    dimensionGrades: {},
    strengths: [],
    weaknesses: []
  };

  // Aggregate issues and recommendations
  for (const [name, result] of Object.entries(dimensions)) {
    const issues = result.issues || [];
    const recommendations = result.recommendations || [];

    summary.totalIssues += issues.length;
    summary.totalRecommendations += recommendations.length;

    // Count by severity
    for (const issue of issues) {
      if (issue.severity === 'high') {
        summary.criticalIssues++;
      } else if (issue.severity === 'medium') {
        summary.mediumIssues++;
      } else {
        summary.lowIssues++;
      }
    }

    // Track dimension grades
    summary.dimensionGrades[name] = result.grade;

    // Identify strengths (A or B grade)
    if (result.grade === 'A' || result.grade === 'B') {
      summary.strengths.push({
        dimension: name,
        grade: result.grade,
        status: result.status
      });
    }

    // Identify weaknesses (D or F grade)
    if (result.grade === 'D' || result.grade === 'F') {
      summary.weaknesses.push({
        dimension: name,
        grade: result.grade,
        status: result.status,
        topIssue: issues[0]?.message || 'Unknown issue'
      });
    }
  }

  return summary;
}

/**
 * Get prioritized action items from all dimensions
 * @param {Object} qualityReport - Complete quality report
 * @returns {Array} Prioritized action items
 */
function getPrioritizedActionItems(qualityReport) {
  const actionItems = {
    high: [],
    medium: [],
    low: []
  };

  // Collect all issues from all dimensions
  for (const [dimension, result] of Object.entries(qualityReport.dimensions)) {
    const issues = result.issues || [];

    for (const issue of issues) {
      const priority = issue.severity || 'medium';
      const actionItem = {
        dimension,
        priority,
        message: issue.message,
        description: issue.description,
        recommendation: getFirstRecommendation(result, issue)
      };

      if (priority === 'high') {
        actionItems.high.push(actionItem);
      } else if (priority === 'medium') {
        actionItems.medium.push(actionItem);
      } else {
        actionItems.low.push(actionItem);
      }
    }
  }

  // Sort within each priority level
  actionItems.high.sort((a, b) => compareIssueImportance(a, b));
  actionItems.medium.sort((a, b) => compareIssueImportance(a, b));
  actionItems.low.sort((a, b) => compareIssueImportance(a, b));

  return {
    high: actionItems.high,
    medium: actionItems.medium,
    low: actionItems.low,
    total: actionItems.high.length + actionItems.medium.length + actionItems.low.length
  };
}

/**
 * Get first relevant recommendation for an issue
 * @param {Object} result - Dimension result
 * @param {Object} issue - Specific issue
 * @returns {string} Recommendation
 * @private
 */
function getFirstRecommendation(result, issue) {
  const recommendations = result.recommendations || [];
  if (recommendations.length > 0) {
    return recommendations[0];
  }
  return 'Review test suite and address this issue';
}

/**
 * Compare issue importance for sorting
 * @param {Object} a - First issue
 * @param {Object} b - Second issue
 * @returns {number} Comparison result
 * @private
 */
function compareIssueImportance(a, b) {
  // Prioritize by dimension importance
  const dimensionPriority = {
    coverage: 1,
    independence: 2,
    assertion: 3,
    'edge-case': 4,
    maintainability: 5,
    performance: 6
  };

  const aPriority = dimensionPriority[a.dimension] || 999;
  const bPriority = dimensionPriority[b.dimension] || 999;

  return aPriority - bPriority;
}

/**
 * Generate executive summary for quality report
 * @param {Object} qualityReport - Complete quality report
 * @returns {Object} Executive summary
 */
function generateExecutiveSummary(qualityReport) {
  const { overallGrade, overallScore, summary, dimensions } = qualityReport;

  const totalTests =
    dimensions.performance?.metrics?.testCount ||
    dimensions.assertion?.metrics?.totalTests ||
    0;

  return {
    overallGrade,
    overallScore,
    status: qualityReport.overallStatus,
    totalTests,
    totalIssues: summary.totalIssues,
    criticalIssues: summary.criticalIssues,
    strengths: summary.strengths,
    weaknesses: summary.weaknesses,
    topPriority: identifyTopPriority(dimensions),
    testSuiteHealth: getTestSuiteHealth(overallGrade, summary)
  };
}

/**
 * Identify top priority area for improvement
 * @param {Object} dimensions - All dimension results
 * @returns {Object} Top priority
 * @private
 */
function identifyTopPriority(dimensions) {
  let worstDimension = null;
  let worstScore = 100;

  for (const [name, result] of Object.entries(dimensions)) {
    if (result.score < worstScore) {
      worstScore = result.score;
      worstDimension = { name, ...result };
    }
  }

  return worstDimension
    ? {
        dimension: worstDimension.name,
        grade: worstDimension.grade,
        score: worstDimension.score,
        mainIssue: worstDimension.issues?.[0]?.message || 'Unknown'
      }
    : null;
}

/**
 * Get test suite health description
 * @param {string} grade - Overall grade
 * @param {Object} summary - Summary data
 * @returns {string} Health description
 * @private
 */
function getTestSuiteHealth(grade, summary) {
  if (grade === 'A' && summary.criticalIssues === 0) {
    return 'Excellent - Test suite is healthy and well-maintained';
  }

  if (grade === 'B' && summary.criticalIssues < 3) {
    return 'Good - Test suite is solid with minor improvements needed';
  }

  if (grade === 'C') {
    return 'Fair - Test suite needs attention in several areas';
  }

  if (grade === 'D') {
    return 'Needs Improvement - Significant issues require immediate attention';
  }

  return 'Critical - Test suite requires major refactoring';
}

module.exports = {
  evaluateQuality,
  getPrioritizedActionItems,
  generateExecutiveSummary
};
