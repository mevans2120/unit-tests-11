/**
 * NYC Coverage Adapter - Parse NYC coverage reports
 *
 * Adapts NYC coverage output to standardized format for quality evaluation.
 */

const path = require('path');
const { fileExists, readJsonFile } = require('../../utils/file-utils');
const { logger } = require('../../utils/logger');

/**
 * Parse NYC coverage data
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Standardized coverage data
 */
async function parseNYCCoverage(projectPath) {
  try {
    const coveragePath = path.join(projectPath, 'coverage/coverage-summary.json');

    if (!(await fileExists(coveragePath))) {
      logger.warn('NYC coverage summary not found', { path: coveragePath });
      return null;
    }

    const coverageData = await readJsonFile(coveragePath);

    return standardizeNYCCoverage(coverageData);
  } catch (error) {
    logger.error('Failed to parse NYC coverage', { error: error.message });
    return null;
  }
}

/**
 * Standardize NYC coverage data to common format
 * @param {Object} nycData - Raw NYC coverage data
 * @returns {Object} Standardized coverage data
 */
function standardizeNYCCoverage(nycData) {
  const total = nycData.total || {};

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
  for (const [filePath, fileData] of Object.entries(nycData)) {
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
 * Get coverage thresholds from NYC config
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object|null>} Coverage thresholds or null
 */
async function getNYCThresholds(projectPath) {
  try {
    // Check package.json for NYC config
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      if (packageJson.nyc && packageJson.nyc['check-coverage']) {
        return {
          lines: packageJson.nyc.lines || 0,
          statements: packageJson.nyc.statements || 0,
          functions: packageJson.nyc.functions || 0,
          branches: packageJson.nyc.branches || 0
        };
      }
    }

    // Check .nycrc file
    const nycrcPath = path.join(projectPath, '.nycrc');
    if (await fileExists(nycrcPath)) {
      const nycrc = await readJsonFile(nycrcPath);
      if (nycrc['check-coverage']) {
        return {
          lines: nycrc.lines || 0,
          statements: nycrc.statements || 0,
          functions: nycrc.functions || 0,
          branches: nycrc.branches || 0
        };
      }
    }

    return null;
  } catch (error) {
    logger.warn('Failed to get NYC thresholds', { error: error.message });
    return null;
  }
}

module.exports = {
  parseNYCCoverage,
  standardizeNYCCoverage,
  getUncoveredLines,
  getNYCThresholds
};
