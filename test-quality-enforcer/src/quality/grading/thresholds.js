/**
 * Grading Thresholds - Define quality grading thresholds for each dimension
 *
 * Provides standardized grading thresholds (A-F) for all quality dimensions:
 * - Coverage
 * - Performance
 * - Assertion Quality
 * - Edge Case Coverage
 * - Test Independence
 * - Maintainability
 */

/**
 * Coverage thresholds (percentage-based)
 * Applies to lines, branches, functions, and statements
 */
const COVERAGE_THRESHOLDS = {
  A: { min: 90, status: 'excellent' },
  B: { min: 80, status: 'good' },
  C: { min: 70, status: 'fair' },
  D: { min: 60, status: 'needs-improvement' },
  F: { min: 0, status: 'needs-improvement' }
};

/**
 * Performance thresholds (milliseconds)
 */
const PERFORMANCE_THRESHOLDS = {
  A: {
    maxSuiteTime: 5000,
    maxAvgTestTime: 100,
    maxSlowTests: 0,
    status: 'excellent'
  },
  B: {
    maxSuiteTime: 15000,
    maxAvgTestTime: 250,
    maxSlowTests: 2,
    status: 'good'
  },
  C: {
    maxSuiteTime: 30000,
    maxAvgTestTime: 500,
    maxSlowTests: 5,
    status: 'fair'
  },
  D: {
    maxSuiteTime: 60000,
    maxAvgTestTime: 1000,
    maxSlowTests: 10,
    status: 'needs-improvement'
  },
  F: {
    maxSuiteTime: Infinity,
    maxAvgTestTime: Infinity,
    maxSlowTests: Infinity,
    status: 'needs-improvement'
  }
};

/**
 * Assertion quality thresholds (percentage of specific vs weak assertions)
 */
const ASSERTION_THRESHOLDS = {
  A: {
    minSpecificPercentage: 90,
    maxWeakAssertions: 5,
    minAssertionsPerTest: 1,
    status: 'excellent'
  },
  B: {
    minSpecificPercentage: 75,
    maxWeakAssertions: 10,
    minAssertionsPerTest: 1,
    status: 'good'
  },
  C: {
    minSpecificPercentage: 60,
    maxWeakAssertions: 25,
    minAssertionsPerTest: 1,
    status: 'fair'
  },
  D: {
    minSpecificPercentage: 40,
    maxWeakAssertions: 50,
    minAssertionsPerTest: 0,
    status: 'needs-improvement'
  },
  F: {
    minSpecificPercentage: 0,
    maxWeakAssertions: Infinity,
    minAssertionsPerTest: 0,
    status: 'needs-improvement'
  }
};

/**
 * Edge case coverage thresholds (percentage)
 */
const EDGE_CASE_THRESHOLDS = {
  A: {
    minCoveragePercentage: 90,
    minBoundaryTests: 5,
    minErrorTests: 3,
    minNullTests: 3,
    status: 'excellent'
  },
  B: {
    minCoveragePercentage: 75,
    minBoundaryTests: 3,
    minErrorTests: 2,
    minNullTests: 2,
    status: 'good'
  },
  C: {
    minCoveragePercentage: 60,
    minBoundaryTests: 2,
    minErrorTests: 1,
    minNullTests: 1,
    status: 'fair'
  },
  D: {
    minCoveragePercentage: 40,
    minBoundaryTests: 1,
    minErrorTests: 0,
    minNullTests: 0,
    status: 'needs-improvement'
  },
  F: {
    minCoveragePercentage: 0,
    minBoundaryTests: 0,
    minErrorTests: 0,
    minNullTests: 0,
    status: 'needs-improvement'
  }
};

/**
 * Test independence thresholds
 */
const INDEPENDENCE_THRESHOLDS = {
  A: {
    maxOrderDependencies: 0,
    maxSharedStateIssues: 0,
    randomOrderPassRate: 100,
    status: 'excellent'
  },
  B: {
    maxOrderDependencies: 1,
    maxSharedStateIssues: 1,
    randomOrderPassRate: 95,
    status: 'good'
  },
  C: {
    maxOrderDependencies: 3,
    maxSharedStateIssues: 3,
    randomOrderPassRate: 85,
    status: 'fair'
  },
  D: {
    maxOrderDependencies: 5,
    maxSharedStateIssues: 5,
    randomOrderPassRate: 70,
    status: 'needs-improvement'
  },
  F: {
    maxOrderDependencies: Infinity,
    maxSharedStateIssues: Infinity,
    randomOrderPassRate: 0,
    status: 'needs-improvement'
  }
};

/**
 * Maintainability thresholds
 */
const MAINTAINABILITY_THRESHOLDS = {
  A: {
    maxAvgComplexity: 5,
    maxDuplicationPercentage: 5,
    minGoodNamingPercentage: 95,
    maxAvgTestLength: 50,
    status: 'excellent'
  },
  B: {
    maxAvgComplexity: 10,
    maxDuplicationPercentage: 10,
    minGoodNamingPercentage: 85,
    maxAvgTestLength: 75,
    status: 'good'
  },
  C: {
    maxAvgComplexity: 15,
    maxDuplicationPercentage: 20,
    minGoodNamingPercentage: 70,
    maxAvgTestLength: 100,
    status: 'fair'
  },
  D: {
    maxAvgComplexity: 25,
    maxDuplicationPercentage: 35,
    minGoodNamingPercentage: 50,
    maxAvgTestLength: 150,
    status: 'needs-improvement'
  },
  F: {
    maxAvgComplexity: Infinity,
    maxDuplicationPercentage: 100,
    minGoodNamingPercentage: 0,
    maxAvgTestLength: Infinity,
    status: 'needs-improvement'
  }
};

/**
 * Overall grade weights (used for calculating overall grade)
 */
const DIMENSION_WEIGHTS = {
  coverage: 0.25,
  independence: 0.15,
  assertion: 0.15,
  edgeCase: 0.15,
  maintainability: 0.15,
  performance: 0.15
};

/**
 * Grade to numeric score mapping (for weighted average)
 */
const GRADE_TO_SCORE = {
  A: 95,
  B: 85,
  C: 75,
  D: 65,
  F: 50
};

/**
 * Numeric score to grade mapping
 */
const SCORE_TO_GRADE = [
  { min: 90, grade: 'A' },
  { min: 80, grade: 'B' },
  { min: 70, grade: 'C' },
  { min: 60, grade: 'D' },
  { min: 0, grade: 'F' }
];

module.exports = {
  COVERAGE_THRESHOLDS,
  PERFORMANCE_THRESHOLDS,
  ASSERTION_THRESHOLDS,
  EDGE_CASE_THRESHOLDS,
  INDEPENDENCE_THRESHOLDS,
  MAINTAINABILITY_THRESHOLDS,
  DIMENSION_WEIGHTS,
  GRADE_TO_SCORE,
  SCORE_TO_GRADE
};
