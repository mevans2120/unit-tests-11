/**
 * c8 Coverage Adapter - Parse c8 coverage reports
 *
 * Adapts c8 coverage output to standardized format for quality evaluation.
 * c8 uses V8's built-in coverage and follows a similar format to NYC.
 */

const path = require('path');
const { fileExists, readJsonFile } = require('../../utils/file-utils');
const { logger } = require('../../utils/logger');

/**
 * Parse c8 coverage data
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Standardized coverage data
 */
async function parseC8Coverage(projectPath) {
  try {
    const coveragePath = path.join(projectPath, 'coverage/coverage-summary.json');

    if (!(await fileExists(coveragePath))) {
      logger.warn('c8 coverage summary not found', { path: coveragePath });
      return null;
    }

    const coverageData = await readJsonFile(coveragePath);

    return standardizeC8Coverage(coverageData);
  } catch (error) {
    logger.error('Failed to parse c8 coverage', { error: error.message });
    return null;
  }
}

/**
 * Standardize c8 coverage data to common format
 * c8 uses the same format as NYC (Istanbul)
 * @param {Object} c8Data - Raw c8 coverage data
 * @returns {Object} Standardized coverage data
 */
function standardizeC8Coverage(c8Data) {
  const total = c8Data.total || {};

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
  for (const [filePath, fileData] of Object.entries(c8Data)) {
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
 * Get coverage thresholds from c8 config
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object|null>} Coverage thresholds or null
 */
async function getC8Thresholds(projectPath) {
  try {
    // Check package.json for c8 config
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      if (packageJson.c8 && packageJson.c8['check-coverage']) {
        return {
          lines: packageJson.c8.lines || 0,
          statements: packageJson.c8.statements || 0,
          functions: packageJson.c8.functions || 0,
          branches: packageJson.c8.branches || 0
        };
      }
    }

    // Check .c8rc file
    const c8rcPath = path.join(projectPath, '.c8rc');
    if (await fileExists(c8rcPath)) {
      const c8rc = await readJsonFile(c8rcPath);
      if (c8rc['check-coverage']) {
        return {
          lines: c8rc.lines || 0,
          statements: c8rc.statements || 0,
          functions: c8rc.functions || 0,
          branches: c8rc.branches || 0
        };
      }
    }

    return null;
  } catch (error) {
    logger.warn('Failed to get c8 thresholds', { error: error.message });
    return null;
  }
}

module.exports = {
  parseC8Coverage,
  standardizeC8Coverage,
  getUncoveredLines,
  getC8Thresholds
};
