/**
 * Jest Coverage Adapter - Parse Jest coverage reports
 *
 * Adapts Jest coverage output to standardized format for quality evaluation.
 * Jest uses Istanbul for coverage, so format is similar to NYC.
 */

const path = require('path');
const { fileExists, readJsonFile } = require('../../utils/file-utils');
const { logger } = require('../../utils/logger');

/**
 * Parse Jest coverage data
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Standardized coverage data
 */
async function parseJestCoverage(projectPath) {
  try {
    const coveragePath = path.join(projectPath, 'coverage/coverage-summary.json');

    if (!(await fileExists(coveragePath))) {
      logger.warn('Jest coverage summary not found', { path: coveragePath });
      return null;
    }

    const coverageData = await readJsonFile(coveragePath);

    return standardizeJestCoverage(coverageData);
  } catch (error) {
    logger.error('Failed to parse Jest coverage', { error: error.message });
    return null;
  }
}

/**
 * Standardize Jest coverage data to common format
 * Jest uses Istanbul format (same as NYC)
 * @param {Object} jestData - Raw Jest coverage data
 * @returns {Object} Standardized coverage data
 */
function standardizeJestCoverage(jestData) {
  const total = jestData.total || {};

  const standardized = {
    total: {
      lines: {
        covered: total.lines?.covered || 0,
        total: total.lines?.total || 0,
        percentage: total.lines?.pct || 0
      },
      statements: {
        covered: total.statements?.covered || 0,
        total: total.statements?.total || 0,
        percentage: total.statements?.pct || 0
      },
      functions: {
        covered: total.functions?.covered || 0,
        total: total.functions?.total || 0,
        percentage: total.functions?.pct || 0
      },
      branches: {
        covered: total.branches?.covered || 0,
        total: total.branches?.total || 0,
        percentage: total.branches?.pct || 0
      }
    },
    files: {}
  };

  // Parse per-file coverage
  for (const [filePath, fileData] of Object.entries(jestData)) {
    if (filePath === 'total') continue;

    standardized.files[filePath] = {
      lines: {
        covered: fileData.lines?.covered || 0,
        total: fileData.lines?.total || 0,
        percentage: fileData.lines?.pct || 0
      },
      statements: {
        covered: fileData.statements?.covered || 0,
        total: fileData.statements?.total || 0,
        percentage: fileData.statements?.pct || 0
      },
      functions: {
        covered: fileData.functions?.covered || 0,
        total: fileData.functions?.total || 0,
        percentage: fileData.functions?.pct || 0
      },
      branches: {
        covered: fileData.branches?.covered || 0,
        total: fileData.branches?.total || 0,
        percentage: fileData.branches?.pct || 0
      }
    };
  }

  return standardized;
}

/**
 * Get uncovered lines for a specific file
 * @param {string} projectPath - Project root path
 * @param {string} filePath - File path relative to project
 * @returns {Promise<Array>} Array of uncovered line numbers
 */
async function getUncoveredLines(projectPath, filePath) {
  try {
    const coveragePath = path.join(projectPath, 'coverage/coverage-final.json');

    if (!(await fileExists(coveragePath))) {
      return [];
    }

    const coverageData = await readJsonFile(coveragePath);
    const absolutePath = path.isAbsolute(filePath)
      ? filePath
      : path.join(projectPath, filePath);

    const fileData = coverageData[absolutePath];
    if (!fileData) {
      return [];
    }

    // Extract uncovered lines from statement map
    const uncoveredLines = [];
    const statementMap = fileData.statementMap || {};
    const statements = fileData.s || {};

    for (const [key, count] of Object.entries(statements)) {
      if (count === 0 && statementMap[key]) {
        const location = statementMap[key];
        if (location.start && location.start.line) {
          uncoveredLines.push(location.start.line);
        }
      }
    }

    return [...new Set(uncoveredLines)].sort((a, b) => a - b);
  } catch (error) {
    logger.error('Failed to get uncovered lines', {
      error: error.message,
      filePath
    });
    return [];
  }
}

/**
 * Get coverage thresholds from Jest config
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object|null>} Coverage thresholds or null
 */
async function getJestThresholds(projectPath) {
  try {
    // Check package.json for Jest config
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      if (packageJson.jest && packageJson.jest.coverageThreshold) {
        const global = packageJson.jest.coverageThreshold.global || {};
        return {
          lines: global.lines || 0,
          statements: global.statements || 0,
          functions: global.functions || 0,
          branches: global.branches || 0
        };
      }
    }

    // Check jest.config.js (require can't be used async, so we skip for now)
    // In a real implementation, we'd need to execute the config file

    return null;
  } catch (error) {
    logger.warn('Failed to get Jest thresholds', { error: error.message });
    return null;
  }
}

/**
 * Get Jest test results with coverage
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object|null>} Test results with coverage
 */
async function getJestTestResults(projectPath) {
  try {
    // Jest can output test results to a file
    const resultsPath = path.join(projectPath, 'test-results.json');

    if (!(await fileExists(resultsPath))) {
      return null;
    }

    const results = await readJsonFile(resultsPath);
    return results;
  } catch (error) {
    logger.warn('Failed to get Jest test results', { error: error.message });
    return null;
  }
}

module.exports = {
  parseJestCoverage,
  standardizeJestCoverage,
  getUncoveredLines,
  getJestThresholds,
  getJestTestResults
};
