/**
 * Grader - Convert quality metrics to letter grades (A-F)
 *
 * Applies threshold-based grading to quality evaluation metrics
 * and calculates overall test suite grade based on weighted dimensions.
 */

const {
  COVERAGE_THRESHOLDS,
  PERFORMANCE_THRESHOLDS,
  ASSERTION_THRESHOLDS,
  EDGE_CASE_THRESHOLDS,
  INDEPENDENCE_THRESHOLDS,
  MAINTAINABILITY_THRESHOLDS,
  DIMENSION_WEIGHTS,
  GRADE_TO_SCORE,
  SCORE_TO_GRADE
} = require('./thresholds');

/**
 * Grade coverage metrics
 * @param {Object} metrics - Coverage metrics
 * @param {number} metrics.lines - Line coverage percentage
 * @param {number} metrics.branches - Branch coverage percentage
 * @param {number} metrics.functions - Function coverage percentage
 * @param {number} metrics.statements - Statement coverage percentage
 * @returns {Object} Grade result
 */
function gradeCoverage(metrics) {
  // Use the minimum coverage across all dimensions
  const minCoverage = Math.min(
    metrics.lines || 0,
    metrics.branches || 0,
    metrics.functions || 0,
    metrics.statements || 0
  );

  // Determine grade based on minimum coverage
  for (const [grade, threshold] of Object.entries(COVERAGE_THRESHOLDS)) {
    if (minCoverage >= threshold.min) {
      return {
        grade,
        status: threshold.status,
        score: minCoverage
      };
    }
  }

  return {
    grade: 'F',
    status: 'needs-improvement',
    score: minCoverage
  };
}

/**
 * Grade performance metrics
 * @param {Object} metrics - Performance metrics
 * @param {number} metrics.totalTime - Total suite execution time (ms)
 * @param {number} metrics.avgTestTime - Average test execution time (ms)
 * @param {number} metrics.slowTestCount - Number of slow tests
 * @returns {Object} Grade result
 */
function gradePerformance(metrics) {
  const { totalTime = 0, avgTestTime = 0, slowTestCount = 0 } = metrics;

  // Check against each grade threshold
  for (const [grade, threshold] of Object.entries(PERFORMANCE_THRESHOLDS)) {
    if (
      totalTime <= threshold.maxSuiteTime &&
      avgTestTime <= threshold.maxAvgTestTime &&
      slowTestCount <= threshold.maxSlowTests
    ) {
      return {
        grade,
        status: threshold.status,
        score: calculatePerformanceScore(totalTime, avgTestTime, slowTestCount)
      };
    }
  }

  return {
    grade: 'F',
    status: 'needs-improvement',
    score: 0
  };
}

/**
 * Calculate performance score (0-100)
 * @param {number} totalTime - Total time in ms
 * @param {number} avgTime - Average time in ms
 * @param {number} slowCount - Slow test count
 * @returns {number} Score 0-100
 * @private
 */
function calculatePerformanceScore(totalTime, avgTime, slowCount) {
  // Normalize metrics to 0-100 scale
  const timeScore = Math.max(0, 100 - (totalTime / 600)); // 60s = 0 points
  const avgScore = Math.max(0, 100 - (avgTime / 10)); // 1000ms = 0 points
  const slowScore = Math.max(0, 100 - (slowCount * 5)); // 20 slow tests = 0 points

  return Math.round((timeScore + avgScore + slowScore) / 3);
}

/**
 * Grade assertion quality metrics
 * @param {Object} metrics - Assertion metrics
 * @param {number} metrics.specificPercentage - Percentage of specific assertions
 * @param {number} metrics.weakAssertionCount - Count of weak assertions
 * @param {number} metrics.avgAssertionsPerTest - Average assertions per test
 * @returns {Object} Grade result
 */
function gradeAssertionQuality(metrics) {
  const {
    specificPercentage = 0,
    weakAssertionCount = Infinity,
    avgAssertionsPerTest = 0
  } = metrics;

  for (const [grade, threshold] of Object.entries(ASSERTION_THRESHOLDS)) {
    if (
      specificPercentage >= threshold.minSpecificPercentage &&
      weakAssertionCount <= threshold.maxWeakAssertions &&
      avgAssertionsPerTest >= threshold.minAssertionsPerTest
    ) {
      return {
        grade,
        status: threshold.status,
        score: specificPercentage
      };
    }
  }

  return {
    grade: 'F',
    status: 'needs-improvement',
    score: specificPercentage
  };
}

/**
 * Grade edge case coverage metrics
 * @param {Object} metrics - Edge case metrics
 * @param {number} metrics.coveragePercentage - Percentage of edge cases covered
 * @param {number} metrics.boundaryTestCount - Count of boundary tests
 * @param {number} metrics.errorTestCount - Count of error handling tests
 * @param {number} metrics.nullTestCount - Count of null/undefined tests
 * @returns {Object} Grade result
 */
function gradeEdgeCaseCoverage(metrics) {
  const {
    coveragePercentage = 0,
    boundaryTestCount = 0,
    errorTestCount = 0,
    nullTestCount = 0
  } = metrics;

  for (const [grade, threshold] of Object.entries(EDGE_CASE_THRESHOLDS)) {
    if (
      coveragePercentage >= threshold.minCoveragePercentage &&
      boundaryTestCount >= threshold.minBoundaryTests &&
      errorTestCount >= threshold.minErrorTests &&
      nullTestCount >= threshold.minNullTests
    ) {
      return {
        grade,
        status: threshold.status,
        score: coveragePercentage
      };
    }
  }

  return {
    grade: 'F',
    status: 'needs-improvement',
    score: coveragePercentage
  };
}

/**
 * Grade test independence metrics
 * @param {Object} metrics - Independence metrics
 * @param {number} metrics.orderDependencies - Count of order dependencies
 * @param {number} metrics.sharedStateIssues - Count of shared state issues
 * @param {number} metrics.randomOrderPassRate - Pass rate when run in random order
 * @returns {Object} Grade result
 */
function gradeIndependence(metrics) {
  const {
    orderDependencies = Infinity,
    sharedStateIssues = Infinity,
    randomOrderPassRate = 0
  } = metrics;

  for (const [grade, threshold] of Object.entries(INDEPENDENCE_THRESHOLDS)) {
    if (
      orderDependencies <= threshold.maxOrderDependencies &&
      sharedStateIssues <= threshold.maxSharedStateIssues &&
      randomOrderPassRate >= threshold.randomOrderPassRate
    ) {
      return {
        grade,
        status: threshold.status,
        score: randomOrderPassRate
      };
    }
  }

  return {
    grade: 'F',
    status: 'needs-improvement',
    score: randomOrderPassRate
  };
}

/**
 * Grade maintainability metrics
 * @param {Object} metrics - Maintainability metrics
 * @param {number} metrics.avgComplexity - Average cyclomatic complexity
 * @param {number} metrics.duplicationPercentage - Code duplication percentage
 * @param {number} metrics.goodNamingPercentage - Percentage with good naming
 * @param {number} metrics.avgTestLength - Average test length (lines)
 * @returns {Object} Grade result
 */
function gradeMaintainability(metrics) {
  const {
    avgComplexity = Infinity,
    duplicationPercentage = 100,
    goodNamingPercentage = 0,
    avgTestLength = Infinity
  } = metrics;

  for (const [grade, threshold] of Object.entries(MAINTAINABILITY_THRESHOLDS)) {
    if (
      avgComplexity <= threshold.maxAvgComplexity &&
      duplicationPercentage <= threshold.maxDuplicationPercentage &&
      goodNamingPercentage >= threshold.minGoodNamingPercentage &&
      avgTestLength <= threshold.maxAvgTestLength
    ) {
      return {
        grade,
        status: threshold.status,
        score: goodNamingPercentage
      };
    }
  }

  return {
    grade: 'F',
    status: 'needs-improvement',
    score: goodNamingPercentage
  };
}

/**
 * Calculate overall grade from individual dimension grades
 * @param {Object} dimensionGrades - Grades for each dimension
 * @param {string} dimensionGrades.coverage - Coverage grade
 * @param {string} dimensionGrades.performance - Performance grade
 * @param {string} dimensionGrades.assertion - Assertion quality grade
 * @param {string} dimensionGrades.edgeCase - Edge case coverage grade
 * @param {string} dimensionGrades.independence - Independence grade
 * @param {string} dimensionGrades.maintainability - Maintainability grade
 * @returns {Object} Overall grade result
 */
function calculateOverallGrade(dimensionGrades) {
  // Convert grades to numeric scores
  const scores = {
    coverage: GRADE_TO_SCORE[dimensionGrades.coverage] || 50,
    performance: GRADE_TO_SCORE[dimensionGrades.performance] || 50,
    assertion: GRADE_TO_SCORE[dimensionGrades.assertion] || 50,
    edgeCase: GRADE_TO_SCORE[dimensionGrades.edgeCase] || 50,
    independence: GRADE_TO_SCORE[dimensionGrades.independence] || 50,
    maintainability: GRADE_TO_SCORE[dimensionGrades.maintainability] || 50
  };

  // Calculate weighted average
  let weightedSum = 0;
  let totalWeight = 0;

  for (const [dimension, weight] of Object.entries(DIMENSION_WEIGHTS)) {
    if (scores[dimension] !== undefined) {
      weightedSum += scores[dimension] * weight;
      totalWeight += weight;
    }
  }

  const averageScore = totalWeight > 0 ? weightedSum / totalWeight : 0;

  // Convert score back to grade
  let overallGrade = 'F';
  for (const { min, grade } of SCORE_TO_GRADE) {
    if (averageScore >= min) {
      overallGrade = grade;
      break;
    }
  }

  return {
    grade: overallGrade,
    score: Math.round(averageScore),
    dimensionScores: scores
  };
}

/**
 * Get status description for a grade
 * @param {string} grade - Letter grade (A-F)
 * @returns {string} Status description
 */
function getGradeStatus(grade) {
  if (grade === 'A') return 'excellent';
  if (grade === 'B') return 'good';
  if (grade === 'C') return 'fair';
  return 'needs-improvement';
}

module.exports = {
  gradeCoverage,
  gradePerformance,
  gradeAssertionQuality,
  gradeEdgeCaseCoverage,
  gradeIndependence,
  gradeMaintainability,
  calculateOverallGrade,
  getGradeStatus
};
