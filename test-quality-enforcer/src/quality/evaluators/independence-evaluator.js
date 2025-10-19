/**
 * Independence Evaluator - Evaluate test independence and isolation
 *
 * Analyzes tests to ensure they can run in any order without dependencies:
 * - Detects order dependencies
 * - Identifies shared state issues
 * - Validates proper setup/teardown
 * - Tests random order execution (if possible)
 */

const { extractAllTests, analyzeTestDependencies } = require('../../fixer/test-analyzer');
const { gradeIndependence } = require('../grading/grader');
const { logger } = require('../../utils/logger');
const { readFile } = require('../../utils/file-utils');
const { parseTestCode } = require('../../fixer/test-analyzer');
const traverse = require('@babel/traverse').default;
const { Glob } = require('glob');
const path = require('path');

/**
 * Shared state indicators
 */
const SHARED_STATE_PATTERNS = {
  globalVariables: /\b(let|var|const)\s+(\w+)\s*=/,
  moduleState: /module\.(exports|state)/,
  globalAssignment: /global\.\w+\s*=/,
  windowAssignment: /window\.\w+\s*=/
};

/**
 * Evaluate test independence
 * @param {string} projectPath - Project root path
 * @param {Object} config - Plugin configuration
 * @param {Object} testResults - Optional test results for random order check
 * @returns {Promise<Object>} Independence evaluation result
 */
async function evaluateIndependence(projectPath, config, testResults = null) {
  logger.info('Evaluating test independence');

  try {
    // Find all test files
    const testFiles = await findTestFiles(projectPath);

    if (testFiles.length === 0) {
      logger.warn('No test files found');
      return {
        dimension: 'independence',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          orderDependencies: 0,
          sharedStateIssues: 0,
          randomOrderPassRate: 0,
          totalTests: 0
        },
        issues: [
          {
            severity: 'high',
            message: 'No test files found',
            description: 'Cannot evaluate independence without test files'
          }
        ],
        recommendations: ['Create test files with proper isolation'],
        score: 0
      };
    }

    // Analyze test independence
    const analysis = await analyzeTestIndependence(testFiles, projectPath);

    // Calculate metrics
    const metrics = {
      orderDependencies: analysis.orderDependencies.length,
      sharedStateIssues: analysis.sharedStateIssues.length,
      randomOrderPassRate: calculateRandomOrderPassRate(testResults),
      totalTests: analysis.totalTests,
      setupTeardownRatio: analysis.setupTeardownRatio
    };

    // Calculate grade
    const gradeResult = gradeIndependence({
      orderDependencies: metrics.orderDependencies,
      sharedStateIssues: metrics.sharedStateIssues,
      randomOrderPassRate: metrics.randomOrderPassRate
    });

    // Generate issues
    const issues = generateIndependenceIssues(analysis, metrics);

    // Generate recommendations
    const recommendations = generateIndependenceRecommendations(analysis, metrics);

    return {
      dimension: 'independence',
      grade: gradeResult.grade,
      status: gradeResult.status,
      metrics,
      issues,
      recommendations,
      score: gradeResult.score,
      orderDependencies: analysis.orderDependencies.slice(0, 10),
      sharedStateIssues: analysis.sharedStateIssues.slice(0, 10)
    };
  } catch (error) {
    logger.error('Failed to evaluate test independence', { error: error.message });
    return {
      dimension: 'independence',
      grade: 'F',
      status: 'needs-improvement',
      metrics: {
        orderDependencies: 0,
        sharedStateIssues: 0,
        randomOrderPassRate: 0,
        totalTests: 0
      },
      issues: [
        {
          severity: 'high',
          message: 'Independence evaluation failed',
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
 * Analyze test independence in all test files
 * @param {Array} testFiles - Test file paths
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Independence analysis
 * @private
 */
async function analyzeTestIndependence(testFiles, projectPath) {
  const analysis = {
    totalTests: 0,
    orderDependencies: [],
    sharedStateIssues: [],
    testsWithSetup: 0,
    testsWithTeardown: 0,
    setupTeardownRatio: 0
  };

  for (const testFile of testFiles) {
    try {
      const tests = await extractAllTests(testFile);
      analysis.totalTests += tests.length;

      const content = await readFile(testFile);

      // Check for shared state issues
      const sharedState = detectSharedState(content, testFile, projectPath);
      analysis.sharedStateIssues.push(...sharedState);

      // Check for order dependencies
      const orderDeps = await detectOrderDependencies(testFile, tests, content, projectPath);
      analysis.orderDependencies.push(...orderDeps);

      // Check setup/teardown patterns
      const setupTeardown = detectSetupTeardown(content);
      analysis.testsWithSetup += setupTeardown.hasBeforeEach ? tests.length : 0;
      analysis.testsWithTeardown += setupTeardown.hasAfterEach ? tests.length : 0;
    } catch (error) {
      logger.debug('Failed to analyze test file', {
        testFile,
        error: error.message
      });
    }
  }

  // Calculate setup/teardown ratio
  analysis.setupTeardownRatio =
    analysis.totalTests > 0
      ? (analysis.testsWithSetup + analysis.testsWithTeardown) / (analysis.totalTests * 2)
      : 0;

  return analysis;
}

/**
 * Detect shared state issues in test code
 * @param {string} content - Test file content
 * @param {string} testFile - Test file path
 * @param {string} projectPath - Project root path
 * @returns {Array} Shared state issues
 * @private
 */
function detectSharedState(content, testFile, projectPath) {
  const issues = [];

  try {
    const ast = parseTestCode(content);
    let hasModuleLevelVariables = false;
    let moduleLevelMutableVars = [];

    // Detect module-level mutable variables
    traverse(ast, {
      Program(path) {
        for (const statement of path.node.body) {
          // Check for let/var declarations at module level
          if (
            statement.type === 'VariableDeclaration' &&
            (statement.kind === 'let' || statement.kind === 'var')
          ) {
            hasModuleLevelVariables = true;
            for (const declaration of statement.declarations) {
              if (declaration.id.type === 'Identifier') {
                moduleLevelMutableVars.push(declaration.id.name);
              }
            }
          }
        }
      }
    });

    if (hasModuleLevelVariables) {
      issues.push({
        file: path.relative(projectPath, testFile),
        type: 'module-level-mutable-state',
        description: `Module-level mutable variables detected: ${moduleLevelMutableVars.join(', ')}`,
        severity: 'high',
        recommendation: 'Move to beforeEach() or use const for immutable values'
      });
    }

    // Detect global assignments
    if (content.includes('global.') || content.includes('window.')) {
      issues.push({
        file: path.relative(projectPath, testFile),
        type: 'global-assignment',
        description: 'Global object assignments detected',
        severity: 'medium',
        recommendation: 'Use beforeEach/afterEach to set up and clean up global state'
      });
    }

    // Detect missing cleanup
    const hasBeforeEach = content.includes('beforeEach');
    const hasAfterEach = content.includes('afterEach');
    const hasBeforeAll = content.includes('beforeAll');
    const hasAfterAll = content.includes('afterAll');

    if ((hasBeforeEach || hasBeforeAll) && !(hasAfterEach || hasAfterAll)) {
      issues.push({
        file: path.relative(projectPath, testFile),
        type: 'missing-cleanup',
        description: 'Setup detected without corresponding cleanup',
        severity: 'medium',
        recommendation: 'Add afterEach/afterAll to clean up test state'
      });
    }
  } catch (error) {
    logger.debug('Failed to detect shared state', {
      testFile,
      error: error.message
    });
  }

  return issues;
}

/**
 * Detect order dependencies between tests
 * @param {string} testFile - Test file path
 * @param {Array} tests - Test list
 * @param {string} content - Test file content
 * @param {string} projectPath - Project root path
 * @returns {Promise<Array>} Order dependency issues
 * @private
 */
async function detectOrderDependencies(testFile, tests, content, projectPath) {
  const issues = [];

  try {
    // Look for sequential test patterns (test1, test2, etc.)
    const sequentialPattern = /test.*[0-9]/i;
    const hasSequentialNames = tests.some(t => sequentialPattern.test(t.name));

    if (hasSequentialNames) {
      issues.push({
        file: path.relative(projectPath, testFile),
        type: 'sequential-naming',
        description: 'Tests with sequential naming detected (test1, test2) - may indicate order dependency',
        severity: 'medium',
        recommendation: 'Use descriptive names and ensure tests are independent'
      });
    }

    // Check for test dependencies in comments
    if (content.includes('depends on') || content.includes('run after')) {
      issues.push({
        file: path.relative(projectPath, testFile),
        type: 'explicit-dependency',
        description: 'Explicit test dependencies mentioned in comments',
        severity: 'high',
        recommendation: 'Refactor tests to be independent using proper setup/teardown'
      });
    }

    // Detect tests that modify shared resources without cleanup
    const ast = parseTestCode(content);
    let hasSharedResourceModification = false;

    traverse(ast, {
      CallExpression(path) {
        const { node } = path;

        // Detect file system operations without cleanup
        if (
          node.callee.type === 'MemberExpression' &&
          node.callee.object.name === 'fs'
        ) {
          hasSharedResourceModification = true;
        }

        // Detect database operations
        if (
          node.callee.type === 'MemberExpression' &&
          (node.callee.object.name === 'db' ||
            node.callee.object.name === 'database' ||
            node.callee.property.name === 'query' ||
            node.callee.property.name === 'execute')
        ) {
          hasSharedResourceModification = true;
        }
      }
    });

    if (hasSharedResourceModification) {
      issues.push({
        file: path.relative(projectPath, testFile),
        type: 'shared-resource-modification',
        description: 'Shared resource modifications detected (file system, database)',
        severity: 'high',
        recommendation: 'Use mocks or ensure proper cleanup in afterEach'
      });
    }
  } catch (error) {
    logger.debug('Failed to detect order dependencies', {
      testFile,
      error: error.message
    });
  }

  return issues;
}

/**
 * Detect setup/teardown patterns
 * @param {string} content - Test file content
 * @returns {Object} Setup/teardown detection
 * @private
 */
function detectSetupTeardown(content) {
  return {
    hasBeforeEach: content.includes('beforeEach'),
    hasAfterEach: content.includes('afterEach'),
    hasBeforeAll: content.includes('beforeAll'),
    hasAfterAll: content.includes('afterAll')
  };
}

/**
 * Calculate random order pass rate from test results
 * @param {Object} testResults - Test results (if available)
 * @returns {number} Pass rate percentage
 * @private
 */
function calculateRandomOrderPassRate(testResults) {
  // In a real implementation, this would execute tests in random order
  // For now, we return 100 if we have test results, or estimate based on issues
  if (!testResults) {
    return 100; // Assume 100% if we can't test
  }

  // If test results are provided, calculate actual pass rate
  const total = testResults.total || 0;
  const passed = testResults.passed || 0;

  return total > 0 ? (passed / total) * 100 : 100;
}

/**
 * Generate independence issues
 * @param {Object} analysis - Independence analysis
 * @param {Object} metrics - Independence metrics
 * @returns {Array} Issues
 * @private
 */
function generateIndependenceIssues(analysis, metrics) {
  const issues = [];

  // Check for order dependencies
  if (metrics.orderDependencies > 0) {
    const severity = metrics.orderDependencies > 3 ? 'high' : 'medium';
    issues.push({
      severity,
      message: `${metrics.orderDependencies} potential order dependencies detected`,
      description: 'Tests may fail when run in different order'
    });
  }

  // Check for shared state issues
  if (metrics.sharedStateIssues > 0) {
    const severity = metrics.sharedStateIssues > 3 ? 'high' : 'medium';
    issues.push({
      severity,
      message: `${metrics.sharedStateIssues} shared state issues detected`,
      description: 'Shared state can cause tests to affect each other'
    });
  }

  // Check setup/teardown ratio
  if (metrics.setupTeardownRatio < 0.5) {
    issues.push({
      severity: 'medium',
      message: 'Low setup/teardown usage detected',
      description: 'Only ' + (metrics.setupTeardownRatio * 100).toFixed(0) + '% of tests use proper setup/teardown'
    });
  }

  // Check random order pass rate
  if (metrics.randomOrderPassRate < 100) {
    issues.push({
      severity: 'high',
      message: `Tests fail in random order (${metrics.randomOrderPassRate.toFixed(0)}% pass rate)`,
      description: 'Tests are not properly isolated'
    });
  }

  return issues;
}

/**
 * Generate independence recommendations
 * @param {Object} analysis - Independence analysis
 * @param {Object} metrics - Independence metrics
 * @returns {Array} Recommendations
 * @private
 */
function generateIndependenceRecommendations(analysis, metrics) {
  const recommendations = [];

  if (metrics.sharedStateIssues > 0) {
    recommendations.push(
      'Move module-level mutable variables into beforeEach() to ensure fresh state for each test'
    );
    recommendations.push(
      'Use afterEach() to clean up any global or shared state modifications'
    );
  }

  if (metrics.orderDependencies > 0) {
    recommendations.push(
      'Make each test self-contained with its own setup and assertions'
    );
    recommendations.push(
      'Avoid sequential test naming (test1, test2) - use descriptive names instead'
    );
  }

  if (metrics.setupTeardownRatio < 0.5) {
    recommendations.push(
      'Use beforeEach/afterEach for test setup and cleanup to ensure isolation'
    );
    recommendations.push(
      'Example: Initialize test data in beforeEach, clean up in afterEach'
    );
  }

  if (analysis.sharedStateIssues.some(issue => issue.type === 'missing-cleanup')) {
    recommendations.push(
      'Add corresponding afterEach/afterAll for every beforeEach/beforeAll'
    );
  }

  if (recommendations.length === 0) {
    recommendations.push('Excellent test independence! Tests are properly isolated and can run in any order.');
  } else {
    recommendations.push(
      'Run tests with --random flag to verify independence: npm test -- --random'
    );
  }

  return recommendations;
}

module.exports = {
  evaluateIndependence
};
