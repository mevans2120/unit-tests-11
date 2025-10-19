/**
 * Assertion Evaluator - Evaluate assertion quality in test suite
 *
 * Analyzes assertions to determine if they are specific vs generic,
 * identifies weak assertions, and checks for missing assertions.
 */

const { extractAllTests, extractTestPurpose } = require('../../fixer/test-analyzer');
const { gradeAssertionQuality } = require('../grading/grader');
const { logger } = require('../../utils/logger');
const { Glob } = require('glob');
const path = require('path');

/**
 * Specific assertion matchers (strong assertions)
 */
const SPECIFIC_ASSERTIONS = new Set([
  'toBe',
  'toEqual',
  'toStrictEqual',
  'toHaveLength',
  'toHaveProperty',
  'toContain',
  'toContainEqual',
  'toMatch',
  'toMatchObject',
  'toHaveBeenCalledWith',
  'toHaveBeenNthCalledWith',
  'toHaveBeenLastCalledWith',
  'toMatchSnapshot',
  'toMatchInlineSnapshot',
  'toThrow',
  'toThrowError'
]);

/**
 * Weak/generic assertion matchers
 */
const WEAK_ASSERTIONS = new Set([
  'toBeTruthy',
  'toBeFalsy',
  'toBeDefined',
  'toBeUndefined',
  'toBeNull',
  'toHaveBeenCalled',
  'toHaveReturned',
  'toHaveProperty' // Can be weak if checking existence without value
]);

/**
 * Evaluate assertion quality across test suite
 * @param {string} projectPath - Project root path
 * @param {Object} config - Plugin configuration
 * @returns {Promise<Object>} Assertion quality evaluation result
 */
async function evaluateAssertionQuality(projectPath, config) {
  logger.info('Evaluating assertion quality');

  try {
    // Find all test files
    const testFiles = await findTestFiles(projectPath);

    if (testFiles.length === 0) {
      logger.warn('No test files found');
      return {
        dimension: 'assertion',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          specificPercentage: 0,
          weakAssertionCount: 0,
          avgAssertionsPerTest: 0,
          totalAssertions: 0,
          totalTests: 0
        },
        issues: [
          {
            severity: 'high',
            message: 'No test files found',
            description: 'Cannot evaluate assertions without test files'
          }
        ],
        recommendations: ['Create test files in your project'],
        score: 0
      };
    }

    // Analyze assertions in all test files
    const analysis = await analyzeAllAssertions(testFiles, projectPath);

    // Calculate metrics
    const metrics = calculateAssertionMetrics(analysis);

    // Calculate grade
    const gradeResult = gradeAssertionQuality({
      specificPercentage: metrics.specificPercentage,
      weakAssertionCount: metrics.weakAssertionCount,
      avgAssertionsPerTest: metrics.avgAssertionsPerTest
    });

    // Generate issues
    const issues = generateAssertionIssues(analysis, metrics);

    // Generate recommendations
    const recommendations = generateAssertionRecommendations(analysis, metrics);

    return {
      dimension: 'assertion',
      grade: gradeResult.grade,
      status: gradeResult.status,
      metrics,
      issues,
      recommendations,
      score: gradeResult.score,
      weakAssertions: analysis.weakAssertions.slice(0, 10), // Top 10
      testsWithoutAssertions: analysis.testsWithoutAssertions.slice(0, 10)
    };
  } catch (error) {
    logger.error('Failed to evaluate assertion quality', { error: error.message });
    return {
      dimension: 'assertion',
      grade: 'F',
      status: 'needs-improvement',
      metrics: {
        specificPercentage: 0,
        weakAssertionCount: 0,
        avgAssertionsPerTest: 0,
        totalAssertions: 0,
        totalTests: 0
      },
      issues: [
        {
          severity: 'high',
          message: 'Assertion evaluation failed',
          description: error.message
        }
      ],
      recommendations: ['Check test file structure and syntax'],
      score: 0,
      error: error.message
    };
  }
}

/**
 * Find all test files in project
 * @param {string} projectPath - Project root path
 * @returns {Promise<Array>} Array of test file paths
 * @private
 */
async function findTestFiles(projectPath) {
  const patterns = [
    '**/*.test.js',
    '**/*.test.ts',
    '**/*.spec.js',
    '**/*.spec.ts',
    '**/__tests__/**/*.js',
    '**/__tests__/**/*.ts'
  ];

  const testFiles = [];
  const glob = new Glob(patterns, {
    cwd: projectPath,
    ignore: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**'],
    absolute: true
  });

  for await (const file of glob) {
    testFiles.push(file);
  }

  return testFiles;
}

/**
 * Analyze assertions in all test files
 * @param {Array} testFiles - Test file paths
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Assertion analysis
 * @private
 */
async function analyzeAllAssertions(testFiles, projectPath) {
  const analysis = {
    totalTests: 0,
    totalAssertions: 0,
    specificAssertions: 0,
    weakAssertions: [],
    testsWithoutAssertions: [],
    assertionTypes: {}
  };

  for (const testFile of testFiles) {
    try {
      const tests = await extractAllTests(testFile);

      for (const test of tests) {
        analysis.totalTests++;

        try {
          const testPurpose = await extractTestPurpose(testFile, test.name);
          const assertions = testPurpose.assertions || [];

          analysis.totalAssertions += assertions.length;

          if (assertions.length === 0) {
            analysis.testsWithoutAssertions.push({
              file: path.relative(projectPath, testFile),
              testName: test.name
            });
          }

          // Categorize assertions
          for (const assertion of assertions) {
            const assertionType = assertion.type;

            // Count assertion types
            analysis.assertionTypes[assertionType] =
              (analysis.assertionTypes[assertionType] || 0) + 1;

            // Check if specific or weak
            if (SPECIFIC_ASSERTIONS.has(assertionType)) {
              analysis.specificAssertions++;
            } else if (WEAK_ASSERTIONS.has(assertionType)) {
              analysis.weakAssertions.push({
                file: path.relative(projectPath, testFile),
                testName: test.name,
                assertionType,
                line: assertion.line
              });
            }
          }
        } catch (error) {
          logger.debug('Failed to extract test purpose', {
            testFile,
            testName: test.name,
            error: error.message
          });
        }
      }
    } catch (error) {
      logger.debug('Failed to analyze test file', {
        testFile,
        error: error.message
      });
    }
  }

  return analysis;
}

/**
 * Calculate assertion metrics
 * @param {Object} analysis - Assertion analysis
 * @returns {Object} Assertion metrics
 * @private
 */
function calculateAssertionMetrics(analysis) {
  const { totalTests, totalAssertions, specificAssertions, weakAssertions } = analysis;

  const specificPercentage =
    totalAssertions > 0 ? (specificAssertions / totalAssertions) * 100 : 0;

  const avgAssertionsPerTest = totalTests > 0 ? totalAssertions / totalTests : 0;

  // Get most common assertion types
  const assertionTypesSorted = Object.entries(analysis.assertionTypes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return {
    totalTests,
    totalAssertions,
    specificAssertions,
    specificPercentage: Math.round(specificPercentage * 10) / 10,
    weakAssertionCount: weakAssertions.length,
    avgAssertionsPerTest: Math.round(avgAssertionsPerTest * 10) / 10,
    testsWithoutAssertionsCount: analysis.testsWithoutAssertions.length,
    mostCommonAssertions: assertionTypesSorted.map(([type, count]) => ({
      type,
      count,
      percentage: Math.round((count / totalAssertions) * 100)
    }))
  };
}

/**
 * Generate assertion quality issues
 * @param {Object} analysis - Assertion analysis
 * @param {Object} metrics - Assertion metrics
 * @returns {Array} Issues
 * @private
 */
function generateAssertionIssues(analysis, metrics) {
  const issues = [];

  // Check for tests without assertions
  if (analysis.testsWithoutAssertions.length > 0) {
    issues.push({
      severity: 'high',
      message: `${analysis.testsWithoutAssertions.length} test(s) have no assertions`,
      description: 'Tests without assertions do not validate any behavior'
    });
  }

  // Check for low specific assertion percentage
  if (metrics.specificPercentage < 60) {
    issues.push({
      severity: 'high',
      message: `Only ${metrics.specificPercentage}% of assertions are specific`,
      description: 'Weak assertions like toBeTruthy() are less reliable than specific assertions like toEqual()'
    });
  } else if (metrics.specificPercentage < 75) {
    issues.push({
      severity: 'medium',
      message: `${metrics.specificPercentage}% of assertions are specific (below 75% threshold)`,
      description: 'Consider using more specific assertions for better test reliability'
    });
  }

  // Check for high weak assertion count
  if (metrics.weakAssertionCount > 25) {
    issues.push({
      severity: 'medium',
      message: `${metrics.weakAssertionCount} weak assertions detected`,
      description: 'Replace weak assertions with more specific ones'
    });
  }

  // Check for low average assertions per test
  if (metrics.avgAssertionsPerTest < 1) {
    issues.push({
      severity: 'high',
      message: `Average of ${metrics.avgAssertionsPerTest} assertions per test`,
      description: 'Tests should have at least one assertion to validate behavior'
    });
  }

  return issues;
}

/**
 * Generate assertion quality recommendations
 * @param {Object} analysis - Assertion analysis
 * @param {Object} metrics - Assertion metrics
 * @returns {Array} Recommendations
 * @private
 */
function generateAssertionRecommendations(analysis, metrics) {
  const recommendations = [];

  if (analysis.testsWithoutAssertions.length > 0) {
    recommendations.push(
      `Add assertions to ${analysis.testsWithoutAssertions.length} test(s) that currently have none`
    );
  }

  if (metrics.weakAssertionCount > 0) {
    recommendations.push(
      'Replace weak assertions (toBeTruthy, toBeFalsy) with specific assertions (toEqual, toBe, toHaveLength)'
    );
    recommendations.push(
      'Example: Replace expect(result).toBeTruthy() with expect(result).toEqual(expectedValue)'
    );
  }

  if (metrics.specificPercentage < 75) {
    recommendations.push(
      'Use specific matchers: toEqual() for values, toHaveLength() for arrays, toHaveProperty() for objects'
    );
    recommendations.push(
      'Avoid generic matchers like toBeDefined() unless specifically testing for undefined'
    );
  }

  if (metrics.avgAssertionsPerTest < 2) {
    recommendations.push(
      'Consider adding multiple assertions per test to thoroughly validate behavior'
    );
  }

  // Suggest improvements based on common assertion types
  if (metrics.mostCommonAssertions.length > 0) {
    const topAssertion = metrics.mostCommonAssertions[0];
    if (WEAK_ASSERTIONS.has(topAssertion.type)) {
      recommendations.push(
        `Most common assertion is ${topAssertion.type} (${topAssertion.percentage}%) - consider using more specific assertions`
      );
    }
  }

  if (recommendations.length === 0) {
    recommendations.push('Excellent assertion quality! Tests use specific, meaningful assertions.');
  }

  return recommendations;
}

module.exports = {
  evaluateAssertionQuality
};
