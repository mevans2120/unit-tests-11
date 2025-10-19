/**
 * Maintainability Evaluator - Evaluate test maintainability
 *
 * Analyzes test code for maintainability factors:
 * - Test naming conventions
 * - Test structure and organization
 * - Code duplication
 * - Test complexity
 * - Test length
 */

const { extractAllTests, parseTestCode } = require('../../fixer/test-analyzer');
const traverse = require('@babel/traverse').default;
const { gradeMaintainability } = require('../grading/grader');
const { logger } = require('../../utils/logger');
const { readFile } = require('../../utils/file-utils');
const { Glob } = require('glob');
const path = require('path');

/**
 * Good naming patterns for tests
 */
const GOOD_NAMING_PATTERNS = [
  /^should\s+/i,
  /^it\s+should\s+/i,
  /^when\s+.*\s+should\s+/i,
  /^given\s+.*\s+should\s+/i,
  /^test\s+\w+/i
];

/**
 * Poor naming patterns
 */
const POOR_NAMING_PATTERNS = [
  /^test\s*$/i,
  /^test\s*\d+$/i,
  /^works$/i,
  /^basic$/i,
  /^simple$/i
];

/**
 * Evaluate test maintainability
 * @param {string} projectPath - Project root path
 * @param {Object} config - Plugin configuration
 * @returns {Promise<Object>} Maintainability evaluation result
 */
async function evaluateMaintainability(projectPath, config) {
  logger.info('Evaluating test maintainability');

  try {
    // Find all test files
    const testFiles = await findTestFiles(projectPath);

    if (testFiles.length === 0) {
      logger.warn('No test files found');
      return {
        dimension: 'maintainability',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          avgComplexity: 0,
          duplicationPercentage: 0,
          goodNamingPercentage: 0,
          avgTestLength: 0,
          totalTests: 0
        },
        issues: [
          {
            severity: 'high',
            message: 'No test files found',
            description: 'Cannot evaluate maintainability without test files'
          }
        ],
        recommendations: ['Create test files with good structure'],
        score: 0
      };
    }

    // Analyze maintainability in all test files
    const analysis = await analyzeTestMaintainability(testFiles, projectPath);

    // Calculate metrics
    const metrics = calculateMaintainabilityMetrics(analysis);

    // Calculate grade
    const gradeResult = gradeMaintainability({
      avgComplexity: metrics.avgComplexity,
      duplicationPercentage: metrics.duplicationPercentage,
      goodNamingPercentage: metrics.goodNamingPercentage,
      avgTestLength: metrics.avgTestLength
    });

    // Generate issues
    const issues = generateMaintainabilityIssues(analysis, metrics);

    // Generate recommendations
    const recommendations = generateMaintainabilityRecommendations(analysis, metrics);

    return {
      dimension: 'maintainability',
      grade: gradeResult.grade,
      status: gradeResult.status,
      metrics,
      issues,
      recommendations,
      score: gradeResult.score,
      poorlyNamedTests: analysis.poorlyNamedTests.slice(0, 10),
      complexTests: analysis.complexTests.slice(0, 10),
      duplicatedCode: analysis.duplicatedCode.slice(0, 10)
    };
  } catch (error) {
    logger.error('Failed to evaluate maintainability', { error: error.message });
    return {
      dimension: 'maintainability',
      grade: 'F',
      status: 'needs-improvement',
      metrics: {
        avgComplexity: 0,
        duplicationPercentage: 0,
        goodNamingPercentage: 0,
        avgTestLength: 0,
        totalTests: 0
      },
      issues: [
        {
          severity: 'high',
          message: 'Maintainability evaluation failed',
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
 * Analyze test maintainability in all test files
 * @param {Array} testFiles - Test file paths
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Maintainability analysis
 * @private
 */
async function analyzeTestMaintainability(testFiles, projectPath) {
  const analysis = {
    totalTests: 0,
    totalLines: 0,
    goodNaming: 0,
    poorlyNamedTests: [],
    complexTests: [],
    duplicatedCode: [],
    testLengths: [],
    complexities: []
  };

  const codeBlocks = []; // For duplication detection

  for (const testFile of testFiles) {
    try {
      const tests = await extractAllTests(testFile);
      const content = await readFile(testFile);
      const lines = content.split('\n');

      analysis.totalTests += tests.length;

      for (const test of tests) {
        // Check naming
        const namingQuality = evaluateTestNaming(test.name);
        if (namingQuality.isGood) {
          analysis.goodNaming++;
        } else {
          analysis.poorlyNamedTests.push({
            file: path.relative(projectPath, testFile),
            testName: test.name,
            reason: namingQuality.reason
          });
        }

        // Calculate test length
        const testStartLine = lines.slice(0, test.start).filter(l => l.trim()).length;
        const testEndLine = lines.slice(0, test.end).filter(l => l.trim()).length;
        const testLength = testEndLine - testStartLine;
        analysis.testLengths.push(testLength);

        if (testLength > 100) {
          analysis.complexTests.push({
            file: path.relative(projectPath, testFile),
            testName: test.name,
            lines: testLength,
            reason: 'Test is too long (>100 lines)'
          });
        }

        // Calculate complexity (approximate using nested blocks and conditions)
        const complexity = calculateComplexity(content.substring(test.start, test.end));
        analysis.complexities.push(complexity);

        if (complexity > 15) {
          const existing = analysis.complexTests.find(
            t => t.testName === test.name && t.file === path.relative(projectPath, testFile)
          );
          if (existing) {
            existing.complexity = complexity;
            existing.reason = `High complexity (${complexity}) and long (${testLength} lines)`;
          } else {
            analysis.complexTests.push({
              file: path.relative(projectPath, testFile),
              testName: test.name,
              complexity,
              reason: `High cyclomatic complexity (${complexity})`
            });
          }
        }

        // Store code blocks for duplication detection
        const testCode = content.substring(test.start, test.end);
        codeBlocks.push({
          file: testFile,
          testName: test.name,
          code: normalizeCode(testCode)
        });
      }

      analysis.totalLines += lines.length;
    } catch (error) {
      logger.debug('Failed to analyze test file', {
        testFile,
        error: error.message
      });
    }
  }

  // Detect code duplication
  analysis.duplicatedCode = detectDuplication(codeBlocks, projectPath);

  return analysis;
}

/**
 * Evaluate test naming quality
 * @param {string} testName - Test name
 * @returns {Object} Naming evaluation
 * @private
 */
function evaluateTestNaming(testName) {
  // Check for poor naming
  for (const pattern of POOR_NAMING_PATTERNS) {
    if (pattern.test(testName)) {
      return {
        isGood: false,
        reason: 'Non-descriptive name'
      };
    }
  }

  // Check for good naming
  for (const pattern of GOOD_NAMING_PATTERNS) {
    if (pattern.test(testName)) {
      return { isGood: true };
    }
  }

  // Check length and descriptiveness
  if (testName.length < 10) {
    return {
      isGood: false,
      reason: 'Name too short (< 10 chars)'
    };
  }

  if (testName.length > 150) {
    return {
      isGood: false,
      reason: 'Name too long (> 150 chars)'
    };
  }

  // If no pattern matched but reasonable length, consider it acceptable
  return { isGood: true };
}

/**
 * Calculate cyclomatic complexity (approximate)
 * @param {string} code - Test code
 * @returns {number} Complexity score
 * @private
 */
function calculateComplexity(code) {
  let complexity = 1; // Base complexity

  try {
    const ast = parseTestCode(code);

    traverse(ast, {
      IfStatement() {
        complexity++;
      },
      ForStatement() {
        complexity++;
      },
      WhileStatement() {
        complexity++;
      },
      DoWhileStatement() {
        complexity++;
      },
      SwitchCase() {
        complexity++;
      },
      ConditionalExpression() {
        complexity++;
      },
      LogicalExpression(path) {
        if (path.node.operator === '||' || path.node.operator === '&&') {
          complexity++;
        }
      },
      CatchClause() {
        complexity++;
      }
    });
  } catch (error) {
    // If parsing fails, estimate complexity from simple patterns
    complexity += (code.match(/\bif\s*\(/g) || []).length;
    complexity += (code.match(/\bfor\s*\(/g) || []).length;
    complexity += (code.match(/\bwhile\s*\(/g) || []).length;
    complexity += (code.match(/\bswitch\s*\(/g) || []).length;
  }

  return complexity;
}

/**
 * Normalize code for duplication detection
 * @param {string} code - Test code
 * @returns {string} Normalized code
 * @private
 */
function normalizeCode(code) {
  return code
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/["'].*?["']/g, 'STRING') // Replace strings
    .replace(/\d+/g, 'NUM') // Replace numbers
    .trim();
}

/**
 * Detect code duplication
 * @param {Array} codeBlocks - Code blocks to compare
 * @param {string} projectPath - Project root path
 * @returns {Array} Duplicated code blocks
 * @private
 */
function detectDuplication(codeBlocks, projectPath) {
  const duplicates = [];
  const seen = new Map();

  for (const block of codeBlocks) {
    // Only check blocks of significant size
    if (block.code.length < 50) continue;

    // Check for similar code (exact match after normalization)
    if (seen.has(block.code)) {
      const original = seen.get(block.code);
      duplicates.push({
        original: {
          file: path.relative(projectPath, original.file),
          testName: original.testName
        },
        duplicate: {
          file: path.relative(projectPath, block.file),
          testName: block.testName
        },
        reason: 'Identical test code detected'
      });
    } else {
      seen.set(block.code, block);
    }
  }

  return duplicates;
}

/**
 * Calculate maintainability metrics
 * @param {Object} analysis - Maintainability analysis
 * @returns {Object} Maintainability metrics
 * @private
 */
function calculateMaintainabilityMetrics(analysis) {
  const { totalTests, goodNaming, complexities, testLengths, duplicatedCode } = analysis;

  const avgComplexity =
    complexities.length > 0
      ? complexities.reduce((sum, c) => sum + c, 0) / complexities.length
      : 0;

  const avgTestLength =
    testLengths.length > 0
      ? testLengths.reduce((sum, l) => sum + l, 0) / testLengths.length
      : 0;

  const goodNamingPercentage = totalTests > 0 ? (goodNaming / totalTests) * 100 : 0;

  const duplicationPercentage =
    totalTests > 0 ? (duplicatedCode.length / totalTests) * 100 : 0;

  return {
    totalTests,
    avgComplexity: Math.round(avgComplexity * 10) / 10,
    avgTestLength: Math.round(avgTestLength),
    goodNamingPercentage: Math.round(goodNamingPercentage * 10) / 10,
    duplicationPercentage: Math.round(duplicationPercentage * 10) / 10,
    poorlyNamedCount: analysis.poorlyNamedTests.length,
    complexTestCount: analysis.complexTests.length,
    duplicateCount: duplicatedCode.length
  };
}

/**
 * Generate maintainability issues
 * @param {Object} analysis - Maintainability analysis
 * @param {Object} metrics - Maintainability metrics
 * @returns {Array} Issues
 * @private
 */
function generateMaintainabilityIssues(analysis, metrics) {
  const issues = [];

  // Check naming quality
  if (metrics.goodNamingPercentage < 70) {
    issues.push({
      severity: 'high',
      message: `Only ${metrics.goodNamingPercentage}% of tests have good naming`,
      description: `${metrics.poorlyNamedCount} tests need better names`
    });
  } else if (metrics.goodNamingPercentage < 85) {
    issues.push({
      severity: 'medium',
      message: `${metrics.goodNamingPercentage}% tests have good naming (below 85% threshold)`,
      description: 'Improve test naming for better maintainability'
    });
  }

  // Check complexity
  if (metrics.avgComplexity > 15) {
    issues.push({
      severity: 'high',
      message: `Average test complexity is ${metrics.avgComplexity} (exceeds 15)`,
      description: `${metrics.complexTestCount} tests are overly complex`
    });
  } else if (metrics.avgComplexity > 10) {
    issues.push({
      severity: 'medium',
      message: `Average test complexity is ${metrics.avgComplexity} (exceeds 10)`,
      description: 'Consider simplifying complex tests'
    });
  }

  // Check duplication
  if (metrics.duplicationPercentage > 20) {
    issues.push({
      severity: 'high',
      message: `${metrics.duplicationPercentage}% code duplication detected`,
      description: `${metrics.duplicateCount} duplicated test blocks found`
    });
  } else if (metrics.duplicationPercentage > 10) {
    issues.push({
      severity: 'medium',
      message: `${metrics.duplicationPercentage}% code duplication detected`,
      description: 'Consider extracting common test setup to helper functions'
    });
  }

  // Check test length
  if (metrics.avgTestLength > 100) {
    issues.push({
      severity: 'medium',
      message: `Average test length is ${metrics.avgTestLength} lines (exceeds 100)`,
      description: 'Long tests are harder to understand and maintain'
    });
  }

  return issues;
}

/**
 * Generate maintainability recommendations
 * @param {Object} analysis - Maintainability analysis
 * @param {Object} metrics - Maintainability metrics
 * @returns {Array} Recommendations
 * @private
 */
function generateMaintainabilityRecommendations(analysis, metrics) {
  const recommendations = [];

  if (metrics.poorlyNamedCount > 0) {
    recommendations.push(
      'Use descriptive test names: "should return error when input is null" instead of "test1"'
    );
    recommendations.push(
      'Follow pattern: "should [expected behavior] when [condition]"'
    );
  }

  if (metrics.complexTestCount > 0) {
    recommendations.push(
      'Split complex tests into smaller, focused tests'
    );
    recommendations.push(
      'Extract setup logic to beforeEach() or helper functions'
    );
  }

  if (metrics.duplicateCount > 0) {
    recommendations.push(
      'Extract duplicated test code into helper functions'
    );
    recommendations.push(
      'Use test.each() or parameterized tests for similar test cases'
    );
  }

  if (metrics.avgTestLength > 75) {
    recommendations.push(
      'Keep tests focused on single behavior - aim for < 50 lines per test'
    );
    recommendations.push(
      'Move complex setup to beforeEach() or factory functions'
    );
  }

  if (recommendations.length === 0) {
    recommendations.push('Excellent maintainability! Tests are well-named, focused, and DRY.');
  }

  return recommendations;
}

module.exports = {
  evaluateMaintainability
};
