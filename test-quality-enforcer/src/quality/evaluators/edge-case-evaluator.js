/**
 * Edge Case Evaluator - Evaluate edge case coverage in test suite
 *
 * Analyzes tests to identify coverage of edge cases including:
 * - Boundary values (min/max, zero, empty)
 * - Null/undefined handling
 * - Error conditions
 * - Special values (negative, infinity, NaN)
 */

const { extractAllTests, extractTestPurpose, parseTestCode } = require('../../fixer/test-analyzer');
const traverse = require('@babel/traverse').default;
const { gradeEdgeCaseCoverage } = require('../grading/grader');
const { logger } = require('../../utils/logger');
const { readFile } = require('../../utils/file-utils');
const { Glob } = require('glob');
const path = require('path');

/**
 * Edge case patterns to detect in test names and code
 */
const EDGE_CASE_PATTERNS = {
  boundary: [
    /\b(zero|0)\b/i,
    /\b(empty|blank)\b/i,
    /\b(max|maximum|min|minimum)\b/i,
    /\b(first|last)\b/i,
    /\b(boundary|edge)\b/i,
    /\b(negative)\b/i
  ],
  null: [
    /\bnull\b/i,
    /\bundefined\b/i,
    /\bmissing\b/i,
    /\bnot\s*provided\b/i
  ],
  error: [
    /\b(error|throw|throws|exception)\b/i,
    /\b(invalid|fail|fails|failure)\b/i,
    /\b(reject|rejects)\b/i
  ],
  special: [
    /\binfinity\b/i,
    /\bNaN\b/i,
    /\bnegative\b/i,
    /\blarge\b/i
  ]
};

/**
 * Evaluate edge case coverage
 * @param {string} projectPath - Project root path
 * @param {Object} config - Plugin configuration
 * @returns {Promise<Object>} Edge case evaluation result
 */
async function evaluateEdgeCaseCoverage(projectPath, config) {
  logger.info('Evaluating edge case coverage');

  try {
    // Find all test files
    const testFiles = await findTestFiles(projectPath);

    if (testFiles.length === 0) {
      logger.warn('No test files found');
      return {
        dimension: 'edge-case',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          coveragePercentage: 0,
          boundaryTestCount: 0,
          errorTestCount: 0,
          nullTestCount: 0,
          specialTestCount: 0,
          totalTests: 0
        },
        issues: [
          {
            severity: 'high',
            message: 'No test files found',
            description: 'Cannot evaluate edge cases without test files'
          }
        ],
        recommendations: ['Create test files with edge case coverage'],
        score: 0
      };
    }

    // Analyze edge cases in all test files
    const analysis = await analyzeAllEdgeCases(testFiles, projectPath);

    // Calculate metrics
    const metrics = calculateEdgeCaseMetrics(analysis);

    // Calculate grade
    const gradeResult = gradeEdgeCaseCoverage({
      coveragePercentage: metrics.coveragePercentage,
      boundaryTestCount: metrics.boundaryTestCount,
      errorTestCount: metrics.errorTestCount,
      nullTestCount: metrics.nullTestCount
    });

    // Generate issues
    const issues = generateEdgeCaseIssues(metrics, analysis);

    // Generate recommendations
    const recommendations = generateEdgeCaseRecommendations(metrics, analysis);

    return {
      dimension: 'edge-case',
      grade: gradeResult.grade,
      status: gradeResult.status,
      metrics,
      issues,
      recommendations,
      score: gradeResult.score,
      edgeCaseTests: analysis.edgeCaseTests,
      missingCategories: analysis.missingCategories
    };
  } catch (error) {
    logger.error('Failed to evaluate edge case coverage', { error: error.message });
    return {
      dimension: 'edge-case',
      grade: 'F',
      status: 'needs-improvement',
      metrics: {
        coveragePercentage: 0,
        boundaryTestCount: 0,
        errorTestCount: 0,
        nullTestCount: 0,
        specialTestCount: 0,
        totalTests: 0
      },
      issues: [
        {
          severity: 'high',
          message: 'Edge case evaluation failed',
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
 * Analyze edge cases in all test files
 * @param {Array} testFiles - Test file paths
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Edge case analysis
 * @private
 */
async function analyzeAllEdgeCases(testFiles, projectPath) {
  const analysis = {
    totalTests: 0,
    boundaryTests: [],
    nullTests: [],
    errorTests: [],
    specialTests: [],
    edgeCaseTests: [],
    categoryCounts: {
      boundary: 0,
      null: 0,
      error: 0,
      special: 0
    },
    missingCategories: []
  };

  for (const testFile of testFiles) {
    try {
      const tests = await extractAllTests(testFile);
      analysis.totalTests += tests.length;

      const content = await readFile(testFile);

      for (const test of tests) {
        const categories = detectEdgeCaseCategories(test.name, content);

        if (categories.length > 0) {
          const edgeCaseTest = {
            file: path.relative(projectPath, testFile),
            testName: test.name,
            categories
          };

          analysis.edgeCaseTests.push(edgeCaseTest);

          // Count by category
          for (const category of categories) {
            analysis.categoryCounts[category]++;

            switch (category) {
              case 'boundary':
                analysis.boundaryTests.push(edgeCaseTest);
                break;
              case 'null':
                analysis.nullTests.push(edgeCaseTest);
                break;
              case 'error':
                analysis.errorTests.push(edgeCaseTest);
                break;
              case 'special':
                analysis.specialTests.push(edgeCaseTest);
                break;
            }
          }
        }
      }
    } catch (error) {
      logger.debug('Failed to analyze test file', {
        testFile,
        error: error.message
      });
    }
  }

  // Identify missing categories
  for (const [category, count] of Object.entries(analysis.categoryCounts)) {
    if (count === 0) {
      analysis.missingCategories.push(category);
    }
  }

  return analysis;
}

/**
 * Detect edge case categories in test name and code
 * @param {string} testName - Test name
 * @param {string} testCode - Test code content
 * @returns {Array} Categories detected
 * @private
 */
function detectEdgeCaseCategories(testName, testCode) {
  const categories = new Set();

  // Check test name against patterns
  for (const [category, patterns] of Object.entries(EDGE_CASE_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(testName)) {
        categories.add(category);
        break;
      }
    }
  }

  // Check code for edge case indicators
  try {
    const ast = parseTestCode(testCode);

    traverse(ast, {
      // Detect null/undefined checks
      BinaryExpression(path) {
        const { node } = path;
        if (
          (node.operator === '===' || node.operator === '==') &&
          (node.right.type === 'NullLiteral' ||
            (node.right.type === 'Identifier' && node.right.name === 'undefined'))
        ) {
          categories.add('null');
        }
      },

      // Detect error handling (try/catch, toThrow)
      TryStatement() {
        categories.add('error');
      },

      CallExpression(path) {
        const { node } = path;

        // toThrow matcher
        if (
          node.callee.type === 'MemberExpression' &&
          node.callee.property.name === 'toThrow'
        ) {
          categories.add('error');
        }

        // Check for zero, empty array, empty string in test
        if (node.arguments) {
          for (const arg of node.arguments) {
            if (arg.type === 'NumericLiteral' && arg.value === 0) {
              categories.add('boundary');
            }
            if (arg.type === 'ArrayExpression' && arg.elements.length === 0) {
              categories.add('boundary');
            }
            if (arg.type === 'StringLiteral' && arg.value === '') {
              categories.add('boundary');
            }
          }
        }
      },

      // Detect special values
      Identifier(path) {
        const { node } = path;
        if (node.name === 'Infinity' || node.name === 'NaN') {
          categories.add('special');
        }
      }
    });
  } catch (error) {
    // If parsing fails, rely on test name patterns only
    logger.debug('Failed to parse test code for edge case detection', {
      error: error.message
    });
  }

  return Array.from(categories);
}

/**
 * Calculate edge case metrics
 * @param {Object} analysis - Edge case analysis
 * @returns {Object} Edge case metrics
 * @private
 */
function calculateEdgeCaseMetrics(analysis) {
  const { totalTests, edgeCaseTests, categoryCounts } = analysis;

  const edgeCaseTestCount = edgeCaseTests.length;
  const coveragePercentage =
    totalTests > 0 ? (edgeCaseTestCount / totalTests) * 100 : 0;

  return {
    totalTests,
    edgeCaseTestCount,
    coveragePercentage: Math.round(coveragePercentage * 10) / 10,
    boundaryTestCount: categoryCounts.boundary,
    nullTestCount: categoryCounts.null,
    errorTestCount: categoryCounts.error,
    specialTestCount: categoryCounts.special,
    missingCategoryCount: analysis.missingCategories.length
  };
}

/**
 * Generate edge case issues
 * @param {Object} metrics - Edge case metrics
 * @param {Object} analysis - Edge case analysis
 * @returns {Array} Issues
 * @private
 */
function generateEdgeCaseIssues(metrics, analysis) {
  const issues = [];

  // Check overall edge case coverage
  if (metrics.coveragePercentage < 40) {
    issues.push({
      severity: 'high',
      message: `Only ${metrics.coveragePercentage}% of tests cover edge cases`,
      description: 'Edge cases are critical for robust code - aim for at least 40% coverage'
    });
  } else if (metrics.coveragePercentage < 60) {
    issues.push({
      severity: 'medium',
      message: `${metrics.coveragePercentage}% edge case coverage (below 60% threshold)`,
      description: 'Consider adding more edge case tests'
    });
  }

  // Check for missing categories
  if (analysis.missingCategories.length > 0) {
    issues.push({
      severity: 'medium',
      message: `Missing edge case categories: ${analysis.missingCategories.join(', ')}`,
      description: 'A complete test suite should cover all edge case categories'
    });
  }

  // Check specific category coverage
  if (metrics.boundaryTestCount === 0) {
    issues.push({
      severity: 'high',
      message: 'No boundary value tests found',
      description: 'Add tests for zero, empty, min/max values'
    });
  }

  if (metrics.errorTestCount === 0) {
    issues.push({
      severity: 'high',
      message: 'No error handling tests found',
      description: 'Add tests for error conditions and exceptions'
    });
  }

  if (metrics.nullTestCount === 0) {
    issues.push({
      severity: 'medium',
      message: 'No null/undefined handling tests found',
      description: 'Add tests for null and undefined inputs'
    });
  }

  return issues;
}

/**
 * Generate edge case recommendations
 * @param {Object} metrics - Edge case metrics
 * @param {Object} analysis - Edge case analysis
 * @returns {Array} Recommendations
 * @private
 */
function generateEdgeCaseRecommendations(metrics, analysis) {
  const recommendations = [];

  if (metrics.boundaryTestCount < 3) {
    recommendations.push(
      'Add boundary value tests: empty arrays/strings, zero, negative numbers, max/min values'
    );
  }

  if (metrics.errorTestCount < 2) {
    recommendations.push(
      'Add error handling tests: invalid inputs, thrown exceptions, rejected promises'
    );
  }

  if (metrics.nullTestCount < 2) {
    recommendations.push(
      'Add null/undefined tests: missing parameters, null values, undefined properties'
    );
  }

  if (metrics.specialTestCount === 0) {
    recommendations.push(
      'Consider testing special values: Infinity, -Infinity, NaN, very large numbers'
    );
  }

  if (analysis.missingCategories.length > 0) {
    recommendations.push(
      `Add tests for missing categories: ${analysis.missingCategories.join(', ')}`
    );
  }

  // General best practices
  if (metrics.coveragePercentage < 60) {
    recommendations.push(
      'Follow the pattern: test happy path, then test edge cases for each function'
    );
    recommendations.push(
      'Use test naming: "should handle empty array", "should throw on null input"'
    );
  }

  if (recommendations.length === 0) {
    recommendations.push('Excellent edge case coverage! Tests cover boundary conditions, errors, and null handling.');
  }

  return recommendations;
}

module.exports = {
  evaluateEdgeCaseCoverage
};
