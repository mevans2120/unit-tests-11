/**
 * Coverage Evaluator - Evaluate code coverage quality
 *
 * Analyzes code coverage metrics and generates quality assessment
 * with grades, identified issues, and recommendations.
 */

const { detectCoverageTools, COVERAGE_TOOLS } = require('../coverage-integration/coverage-tool-detector');
const { parseNYCCoverage } = require('../coverage-integration/nyc-adapter');
const { parseC8Coverage } = require('../coverage-integration/c8-adapter');
const { parseJestCoverage } = require('../coverage-integration/jest-coverage-adapter');
const { gradeCoverage } = require('../grading/grader');
const { logger } = require('../../utils/logger');

/**
 * Evaluate code coverage quality
 * @param {string} projectPath - Project root path
 * @param {Object} config - Plugin configuration
 * @returns {Promise<Object>} Coverage evaluation result
 */
async function evaluateCoverage(projectPath, config) {
  logger.info('Evaluating code coverage');

  try {
    // Detect coverage tools
    const toolDetection = await detectCoverageTools(projectPath);

    if (!toolDetection.hasAnyCoverage) {
      logger.warn('No coverage tools detected');
      return {
        dimension: 'coverage',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          lines: 0,
          branches: 0,
          functions: 0,
          statements: 0
        },
        issues: [
          {
            severity: 'high',
            message: 'No coverage tool detected',
            description: 'Install and configure a coverage tool (Jest, NYC, c8, or Vitest)'
          }
        ],
        recommendations: [
          'Install a coverage tool: npm install --save-dev jest (with coverage) or nyc or c8',
          'Run tests with coverage enabled: npm test -- --coverage',
          'Set coverage thresholds in your configuration'
        ],
        score: 0,
        toolDetected: false
      };
    }

    // Parse coverage data using appropriate adapter
    const coverageData = await parseCoverageData(toolDetection.primaryTool, projectPath);

    if (!coverageData) {
      logger.warn('Coverage data not found or could not be parsed');
      return {
        dimension: 'coverage',
        grade: 'F',
        status: 'needs-improvement',
        metrics: {
          lines: 0,
          branches: 0,
          functions: 0,
          statements: 0
        },
        issues: [
          {
            severity: 'high',
            message: 'Coverage data not found',
            description: 'Coverage tool is installed but no coverage report found. Run tests with coverage enabled.'
          }
        ],
        recommendations: [
          `Run tests with coverage: ${getSuggestedCoverageCommand(toolDetection.primaryTool)}`,
          'Ensure coverage output directory exists (usually ./coverage)',
          'Check that tests are actually running'
        ],
        score: 0,
        toolDetected: true,
        tool: toolDetection.primaryTool
      };
    }

    // Extract metrics
    const metrics = {
      lines: coverageData.total.lines.percentage,
      branches: coverageData.total.branches.percentage,
      functions: coverageData.total.functions.percentage,
      statements: coverageData.total.statements.percentage
    };

    // Calculate grade
    const gradeResult = gradeCoverage(metrics);

    // Identify low coverage files
    const lowCoverageFiles = identifyLowCoverageFiles(
      coverageData.files,
      config.coverageThresholds
    );

    // Generate issues
    const issues = generateCoverageIssues(metrics, lowCoverageFiles, config.coverageThresholds);

    // Generate recommendations
    const recommendations = generateCoverageRecommendations(
      metrics,
      lowCoverageFiles,
      config.coverageThresholds
    );

    return {
      dimension: 'coverage',
      grade: gradeResult.grade,
      status: gradeResult.status,
      metrics: {
        ...metrics,
        totalLines: coverageData.total.lines.total,
        coveredLines: coverageData.total.lines.covered,
        totalBranches: coverageData.total.branches.total,
        coveredBranches: coverageData.total.branches.covered,
        totalFunctions: coverageData.total.functions.total,
        coveredFunctions: coverageData.total.functions.covered,
        totalStatements: coverageData.total.statements.total,
        coveredStatements: coverageData.total.statements.covered
      },
      issues,
      recommendations,
      score: gradeResult.score,
      lowCoverageFiles: lowCoverageFiles.slice(0, 10), // Top 10 files
      toolDetected: true,
      tool: toolDetection.primaryTool
    };
  } catch (error) {
    logger.error('Failed to evaluate coverage', { error: error.message });
    return {
      dimension: 'coverage',
      grade: 'F',
      status: 'needs-improvement',
      metrics: { lines: 0, branches: 0, functions: 0, statements: 0 },
      issues: [
        {
          severity: 'high',
          message: 'Coverage evaluation failed',
          description: error.message
        }
      ],
      recommendations: ['Fix coverage tool configuration', 'Check error logs'],
      score: 0,
      error: error.message
    };
  }
}

/**
 * Parse coverage data using appropriate adapter
 * @param {string} tool - Coverage tool type
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object|null>} Parsed coverage data
 * @private
 */
async function parseCoverageData(tool, projectPath) {
  switch (tool) {
    case COVERAGE_TOOLS.NYC:
      return await parseNYCCoverage(projectPath);
    case COVERAGE_TOOLS.C8:
      return await parseC8Coverage(projectPath);
    case COVERAGE_TOOLS.JEST:
    case COVERAGE_TOOLS.VITEST:
      return await parseJestCoverage(projectPath);
    default:
      logger.warn('Unknown coverage tool', { tool });
      return null;
  }
}

/**
 * Identify files with low coverage
 * @param {Object} files - Coverage data for all files
 * @param {Object} thresholds - Coverage thresholds
 * @returns {Array} Files with low coverage
 * @private
 */
function identifyLowCoverageFiles(files, thresholds) {
  const lowCoverageFiles = [];

  for (const [filePath, fileData] of Object.entries(files)) {
    const minCoverage = Math.min(
      fileData.lines.percentage,
      fileData.branches.percentage,
      fileData.functions.percentage,
      fileData.statements.percentage
    );

    if (minCoverage < thresholds.lines) {
      lowCoverageFiles.push({
        path: filePath,
        coverage: {
          lines: fileData.lines.percentage,
          branches: fileData.branches.percentage,
          functions: fileData.functions.percentage,
          statements: fileData.statements.percentage
        },
        minCoverage,
        gap: thresholds.lines - minCoverage
      });
    }
  }

  // Sort by gap (largest first)
  return lowCoverageFiles.sort((a, b) => b.gap - a.gap);
}

/**
 * Generate coverage issues
 * @param {Object} metrics - Coverage metrics
 * @param {Array} lowCoverageFiles - Files with low coverage
 * @param {Object} thresholds - Coverage thresholds
 * @returns {Array} Issues
 * @private
 */
function generateCoverageIssues(metrics, lowCoverageFiles, thresholds) {
  const issues = [];

  // Check each metric against thresholds
  if (metrics.lines < thresholds.lines) {
    issues.push({
      severity: getSeverity(metrics.lines, thresholds.lines),
      message: `Line coverage (${metrics.lines.toFixed(1)}%) below threshold (${thresholds.lines}%)`,
      description: `${(thresholds.lines - metrics.lines).toFixed(1)}% gap to meet threshold`
    });
  }

  if (metrics.branches < thresholds.branches) {
    issues.push({
      severity: getSeverity(metrics.branches, thresholds.branches),
      message: `Branch coverage (${metrics.branches.toFixed(1)}%) below threshold (${thresholds.branches}%)`,
      description: `${(thresholds.branches - metrics.branches).toFixed(1)}% gap to meet threshold`
    });
  }

  if (metrics.functions < thresholds.functions) {
    issues.push({
      severity: getSeverity(metrics.functions, thresholds.functions),
      message: `Function coverage (${metrics.functions.toFixed(1)}%) below threshold (${thresholds.functions}%)`,
      description: `${(thresholds.functions - metrics.functions).toFixed(1)}% gap to meet threshold`
    });
  }

  if (metrics.statements < thresholds.statements) {
    issues.push({
      severity: getSeverity(metrics.statements, thresholds.statements),
      message: `Statement coverage (${metrics.statements.toFixed(1)}%) below threshold (${thresholds.statements}%)`,
      description: `${(thresholds.statements - metrics.statements).toFixed(1)}% gap to meet threshold`
    });
  }

  // Add issue for files with low coverage
  if (lowCoverageFiles.length > 0) {
    issues.push({
      severity: 'medium',
      message: `${lowCoverageFiles.length} file(s) with coverage below threshold`,
      description: `Focus on: ${lowCoverageFiles.slice(0, 3).map(f => f.path).join(', ')}`
    });
  }

  return issues;
}

/**
 * Generate coverage recommendations
 * @param {Object} metrics - Coverage metrics
 * @param {Array} lowCoverageFiles - Files with low coverage
 * @param {Object} thresholds - Coverage thresholds
 * @returns {Array} Recommendations
 * @private
 */
function generateCoverageRecommendations(metrics, lowCoverageFiles, thresholds) {
  const recommendations = [];

  if (lowCoverageFiles.length > 0) {
    recommendations.push(
      `Priority: Add tests for ${lowCoverageFiles.length} file(s) with low coverage`
    );
    recommendations.push(
      `Start with: ${lowCoverageFiles.slice(0, 3).map(f => f.path).join(', ')}`
    );
  }

  if (metrics.branches < thresholds.branches) {
    recommendations.push(
      'Add tests for conditional logic (if/else, switch, ternary) to improve branch coverage'
    );
  }

  if (metrics.functions < thresholds.functions) {
    recommendations.push(
      'Add tests that call all exported functions and methods'
    );
  }

  if (metrics.lines < thresholds.lines) {
    recommendations.push(
      'Review uncovered lines and add tests for untested code paths'
    );
  }

  if (recommendations.length === 0) {
    recommendations.push('Excellent coverage! Maintain current test quality.');
  }

  return recommendations;
}

/**
 * Get severity level based on gap from threshold
 * @param {number} actual - Actual coverage percentage
 * @param {number} threshold - Target threshold
 * @returns {string} Severity level
 * @private
 */
function getSeverity(actual, threshold) {
  const gap = threshold - actual;
  if (gap > 20) return 'high';
  if (gap > 10) return 'medium';
  return 'low';
}

/**
 * Get suggested coverage command for tool
 * @param {string} tool - Coverage tool
 * @returns {string} Suggested command
 * @private
 */
function getSuggestedCoverageCommand(tool) {
  const commands = {
    [COVERAGE_TOOLS.JEST]: 'npm test -- --coverage',
    [COVERAGE_TOOLS.VITEST]: 'npx vitest --coverage',
    [COVERAGE_TOOLS.NYC]: 'npx nyc npm test',
    [COVERAGE_TOOLS.C8]: 'npx c8 npm test'
  };
  return commands[tool] || 'npm test -- --coverage';
}

module.exports = {
  evaluateCoverage
};
