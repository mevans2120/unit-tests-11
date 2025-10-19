/**
 * Performance Evaluator - Evaluate test suite performance
 *
 * Analyzes test execution times and identifies slow tests.
 * Provides recommendations for performance optimization.
 */

const { gradePerformance } = require('../grading/grader');
const { logger } = require('../../utils/logger');

/**
 * Evaluate test suite performance
 * @param {Object} testResults - Test execution results
 * @param {Object} config - Plugin configuration
 * @returns {Promise<Object>} Performance evaluation result
 */
async function evaluatePerformance(testResults, config) {
  logger.info('Evaluating test performance');

  try {
    if (!testResults || !testResults.tests) {
      logger.warn('No test results provided for performance evaluation');
      return {
        dimension: 'performance',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          totalTime: 0,
          avgTestTime: 0,
          slowTestCount: 0,
          testCount: 0
        },
        issues: [
          {
            severity: 'medium',
            message: 'No test results available',
            description: 'Cannot evaluate performance without test execution data'
          }
        ],
        recommendations: ['Run tests to generate performance metrics'],
        score: 0
      };
    }

    // Calculate performance metrics
    const metrics = calculatePerformanceMetrics(testResults, config);

    // Calculate grade
    const gradeResult = gradePerformance({
      totalTime: metrics.totalTime,
      avgTestTime: metrics.avgTestTime,
      slowTestCount: metrics.slowTestCount
    });

    // Identify slow tests
    const slowTests = identifySlowTests(testResults.tests, config);

    // Generate issues
    const issues = generatePerformanceIssues(metrics, slowTests, config);

    // Generate recommendations
    const recommendations = generatePerformanceRecommendations(metrics, slowTests, config);

    return {
      dimension: 'performance',
      grade: gradeResult.grade,
      status: gradeResult.status,
      metrics,
      issues,
      recommendations,
      score: gradeResult.score,
      slowTests: slowTests.slice(0, 10) // Top 10 slow tests
    };
  } catch (error) {
    logger.error('Failed to evaluate performance', { error: error.message });
    return {
      dimension: 'performance',
      grade: 'F',
      status: 'needs-improvement',
      metrics: {
        totalTime: 0,
        avgTestTime: 0,
        slowTestCount: 0,
        testCount: 0
      },
      issues: [
        {
          severity: 'high',
          message: 'Performance evaluation failed',
          description: error.message
        }
      ],
      recommendations: ['Check test execution and error logs'],
      score: 0,
      error: error.message
    };
  }
}

/**
 * Calculate performance metrics from test results
 * @param {Object} testResults - Test execution results
 * @param {Object} config - Plugin configuration
 * @returns {Object} Performance metrics
 * @private
 */
function calculatePerformanceMetrics(testResults, config) {
  const tests = testResults.tests || [];
  const thresholds = config.performanceThresholds || {
    maxTestTime: 1000,
    avgTestTime: 250
  };

  let totalTime = 0;
  let slowTestCount = 0;
  const testTimes = [];

  for (const test of tests) {
    const duration = test.duration || 0;
    totalTime += duration;
    testTimes.push(duration);

    if (duration > thresholds.maxTestTime) {
      slowTestCount++;
    }
  }

  const testCount = tests.length;
  const avgTestTime = testCount > 0 ? totalTime / testCount : 0;
  const medianTestTime = calculateMedian(testTimes);
  const p95TestTime = calculatePercentile(testTimes, 95);

  return {
    totalTime: Math.round(totalTime),
    avgTestTime: Math.round(avgTestTime),
    medianTestTime: Math.round(medianTestTime),
    p95TestTime: Math.round(p95TestTime),
    slowTestCount,
    testCount,
    fastestTest: testCount > 0 ? Math.min(...testTimes) : 0,
    slowestTest: testCount > 0 ? Math.max(...testTimes) : 0
  };
}

/**
 * Identify slow tests
 * @param {Array} tests - Test results
 * @param {Object} config - Plugin configuration
 * @returns {Array} Slow tests with details
 * @private
 */
function identifySlowTests(tests, config) {
  const threshold = config.performanceThresholds?.maxTestTime || 1000;
  const slowTests = [];

  for (const test of tests) {
    const duration = test.duration || 0;
    if (duration > threshold) {
      slowTests.push({
        name: test.name,
        file: test.file,
        duration,
        slownessFactor: (duration / threshold).toFixed(2),
        category: categorizeSlowTest(duration, threshold)
      });
    }
  }

  // Sort by duration (slowest first)
  return slowTests.sort((a, b) => b.duration - a.duration);
}

/**
 * Categorize slow test by severity
 * @param {number} duration - Test duration in ms
 * @param {number} threshold - Threshold in ms
 * @returns {string} Category
 * @private
 */
function categorizeSlowTest(duration, threshold) {
  const factor = duration / threshold;
  if (factor > 10) return 'extremely-slow';
  if (factor > 5) return 'very-slow';
  if (factor > 2) return 'slow';
  return 'slightly-slow';
}

/**
 * Generate performance issues
 * @param {Object} metrics - Performance metrics
 * @param {Array} slowTests - Slow tests
 * @param {Object} config - Plugin configuration
 * @returns {Array} Issues
 * @private
 */
function generatePerformanceIssues(metrics, slowTests, config) {
  const issues = [];
  const thresholds = config.performanceThresholds || {};

  // Check total suite time
  if (metrics.totalTime > (thresholds.maxSuiteTime || 30000)) {
    const excess = metrics.totalTime - thresholds.maxSuiteTime;
    issues.push({
      severity: excess > 60000 ? 'high' : 'medium',
      message: `Test suite takes ${(metrics.totalTime / 1000).toFixed(1)}s (exceeds ${(thresholds.maxSuiteTime / 1000)}s threshold)`,
      description: `${(excess / 1000).toFixed(1)}s over target`
    });
  }

  // Check average test time
  if (metrics.avgTestTime > (thresholds.avgTestTime || 250)) {
    issues.push({
      severity: 'medium',
      message: `Average test time is ${metrics.avgTestTime}ms (exceeds ${thresholds.avgTestTime}ms threshold)`,
      description: `Tests are running slower than expected on average`
    });
  }

  // Check slow test count
  if (slowTests.length > 0) {
    const extremelySlow = slowTests.filter(t => t.category === 'extremely-slow').length;
    issues.push({
      severity: extremelySlow > 0 ? 'high' : 'medium',
      message: `${slowTests.length} slow test(s) detected`,
      description: extremelySlow > 0
        ? `${extremelySlow} extremely slow tests need immediate attention`
        : `Slowest test: ${slowTests[0].name} (${slowTests[0].duration}ms)`
    });
  }

  return issues;
}

/**
 * Generate performance recommendations
 * @param {Object} metrics - Performance metrics
 * @param {Array} slowTests - Slow tests
 * @param {Object} config - Plugin configuration
 * @returns {Array} Recommendations
 * @private
 */
function generatePerformanceRecommendations(metrics, slowTests, config) {
  const recommendations = [];

  if (slowTests.length > 0) {
    // Group slow tests by category
    const extremelySlow = slowTests.filter(t => t.category === 'extremely-slow');
    const verySlow = slowTests.filter(t => t.category === 'very-slow');

    if (extremelySlow.length > 0) {
      recommendations.push(
        `Priority: Optimize ${extremelySlow.length} extremely slow test(s) - consider mocking, reducing test data, or moving to integration tests`
      );
    }

    if (verySlow.length > 0) {
      recommendations.push(
        `Optimize ${verySlow.length} very slow test(s) - review setup/teardown, database operations, and network calls`
      );
    }

    // Specific optimization strategies
    recommendations.push(
      'Use test.concurrent() for independent tests that can run in parallel'
    );
    recommendations.push(
      'Mock expensive operations (file I/O, network requests, database queries)'
    );
    recommendations.push(
      'Reduce test data size - use minimal fixtures that still validate behavior'
    );
  }

  if (metrics.avgTestTime > 100) {
    recommendations.push(
      'Consider using shared test setup (beforeAll) instead of per-test setup (beforeEach)'
    );
    recommendations.push(
      'Review if tests are doing unnecessary work or waiting for timeouts'
    );
  }

  if (metrics.totalTime > 30000) {
    recommendations.push(
      'Split large test suites into smaller, focused test files'
    );
    recommendations.push(
      'Move slow integration/e2e tests to separate test suite'
    );
  }

  if (recommendations.length === 0) {
    recommendations.push('Excellent performance! Tests are fast and efficient.');
  }

  return recommendations;
}

/**
 * Calculate median of array
 * @param {Array<number>} arr - Array of numbers
 * @returns {number} Median value
 * @private
 */
function calculateMedian(arr) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Calculate percentile of array
 * @param {Array<number>} arr - Array of numbers
 * @param {number} percentile - Percentile (0-100)
 * @returns {number} Percentile value
 * @private
 */
function calculatePercentile(arr, percentile) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

module.exports = {
  evaluatePerformance
};
