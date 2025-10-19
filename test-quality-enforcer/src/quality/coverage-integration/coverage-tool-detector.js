/**
 * Coverage Tool Detector - Detect and identify coverage tools in the project
 *
 * Detects NYC, c8, Jest coverage, and Vitest coverage by examining:
 * - package.json dependencies
 * - Configuration files
 * - Coverage output directories
 */

const path = require('path');
const { fileExists, readJsonFile } = require('../../utils/file-utils');
const { logger } = require('../../utils/logger');

/**
 * Coverage tool types
 */
const COVERAGE_TOOLS = {
  NYC: 'nyc',
  C8: 'c8',
  JEST: 'jest',
  VITEST: 'vitest',
  NONE: 'none'
};

/**
 * Detect NYC coverage tool
 * @param {string} projectPath - Project root path
 * @returns {Promise<boolean>} True if NYC detected
 * @private
 */
async function detectNYC(projectPath) {
  try {
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies
      };

      // Check for NYC in dependencies
      if (deps.nyc) {
        logger.debug('NYC detected in package.json');
        return true;
      }

      // Check for NYC config in package.json
      if (packageJson.nyc) {
        logger.debug('NYC config detected in package.json');
        return true;
      }
    }

    // Check for .nycrc files
    const nycConfigFiles = ['.nycrc', '.nycrc.json', '.nycrc.yml', '.nycrc.yaml'];
    for (const configFile of nycConfigFiles) {
      if (await fileExists(path.join(projectPath, configFile))) {
        logger.debug(`NYC config file detected: ${configFile}`);
        return true;
      }
    }

    // Check for NYC coverage directory
    const nycOutputPath = path.join(projectPath, '.nyc_output');
    if (await fileExists(nycOutputPath)) {
      logger.debug('NYC output directory detected');
      return true;
    }

    return false;
  } catch (error) {
    logger.warn('Error detecting NYC', { error: error.message });
    return false;
  }
}

/**
 * Detect c8 coverage tool
 * @param {string} projectPath - Project root path
 * @returns {Promise<boolean>} True if c8 detected
 * @private
 */
async function detectC8(projectPath) {
  try {
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies
      };

      // Check for c8 in dependencies
      if (deps.c8) {
        logger.debug('c8 detected in package.json');
        return true;
      }

      // Check for c8 config in package.json
      if (packageJson.c8) {
        logger.debug('c8 config detected in package.json');
        return true;
      }
    }

    // Check for .c8rc files
    const c8ConfigFiles = ['.c8rc', '.c8rc.json'];
    for (const configFile of c8ConfigFiles) {
      if (await fileExists(path.join(projectPath, configFile))) {
        logger.debug(`c8 config file detected: ${configFile}`);
        return true;
      }
    }

    return false;
  } catch (error) {
    logger.warn('Error detecting c8', { error: error.message });
    return false;
  }
}

/**
 * Detect Jest coverage
 * @param {string} projectPath - Project root path
 * @returns {Promise<boolean>} True if Jest coverage detected
 * @private
 */
async function detectJest(projectPath) {
  try {
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies
      };

      // Check for Jest in dependencies
      if (deps.jest) {
        logger.debug('Jest detected in package.json');
        return true;
      }

      // Check for Jest config in package.json
      if (packageJson.jest) {
        logger.debug('Jest config detected in package.json');
        return true;
      }
    }

    // Check for Jest config files
    const jestConfigFiles = [
      'jest.config.js',
      'jest.config.ts',
      'jest.config.mjs',
      'jest.config.cjs',
      'jest.config.json'
    ];

    for (const configFile of jestConfigFiles) {
      if (await fileExists(path.join(projectPath, configFile))) {
        logger.debug(`Jest config file detected: ${configFile}`);
        return true;
      }
    }

    // Check for Jest coverage directory
    const coveragePath = path.join(projectPath, 'coverage');
    if (await fileExists(coveragePath)) {
      const coverageJsonPath = path.join(coveragePath, 'coverage-final.json');
      if (await fileExists(coverageJsonPath)) {
        logger.debug('Jest coverage directory detected');
        return true;
      }
    }

    return false;
  } catch (error) {
    logger.warn('Error detecting Jest', { error: error.message });
    return false;
  }
}

/**
 * Detect Vitest coverage
 * @param {string} projectPath - Project root path
 * @returns {Promise<boolean>} True if Vitest coverage detected
 * @private
 */
async function detectVitest(projectPath) {
  try {
    const packageJsonPath = path.join(projectPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
      const packageJson = await readJsonFile(packageJsonPath);
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies
      };

      // Check for Vitest in dependencies
      if (deps.vitest) {
        logger.debug('Vitest detected in package.json');
        return true;
      }
    }

    // Check for Vitest config files
    const vitestConfigFiles = [
      'vitest.config.js',
      'vitest.config.ts',
      'vitest.config.mjs',
      'vite.config.js',
      'vite.config.ts'
    ];

    for (const configFile of vitestConfigFiles) {
      if (await fileExists(path.join(projectPath, configFile))) {
        logger.debug(`Vitest config file detected: ${configFile}`);
        return true;
      }
    }

    return false;
  } catch (error) {
    logger.warn('Error detecting Vitest', { error: error.message });
    return false;
  }
}

/**
 * Detect all available coverage tools in the project
 * @param {string} projectPath - Project root path
 * @returns {Promise<Object>} Detection results
 */
async function detectCoverageTools(projectPath) {
  logger.info('Detecting coverage tools', { projectPath });

  const detected = {
    nyc: await detectNYC(projectPath),
    c8: await detectC8(projectPath),
    jest: await detectJest(projectPath),
    vitest: await detectVitest(projectPath)
  };

  // Determine primary tool (precedence: Jest > Vitest > c8 > NYC)
  let primaryTool = COVERAGE_TOOLS.NONE;
  if (detected.jest) {
    primaryTool = COVERAGE_TOOLS.JEST;
  } else if (detected.vitest) {
    primaryTool = COVERAGE_TOOLS.VITEST;
  } else if (detected.c8) {
    primaryTool = COVERAGE_TOOLS.C8;
  } else if (detected.nyc) {
    primaryTool = COVERAGE_TOOLS.NYC;
  }

  logger.info('Coverage tool detection complete', {
    detected,
    primaryTool
  });

  return {
    detected,
    primaryTool,
    hasAnyCoverage: Object.values(detected).some(Boolean)
  };
}

/**
 * Get coverage report path for detected tool
 * @param {string} tool - Coverage tool type
 * @param {string} projectPath - Project root path
 * @returns {string|null} Coverage report path
 */
function getCoverageReportPath(tool, projectPath) {
  const paths = {
    [COVERAGE_TOOLS.NYC]: path.join(projectPath, 'coverage/coverage-final.json'),
    [COVERAGE_TOOLS.C8]: path.join(projectPath, 'coverage/coverage-final.json'),
    [COVERAGE_TOOLS.JEST]: path.join(projectPath, 'coverage/coverage-final.json'),
    [COVERAGE_TOOLS.VITEST]: path.join(projectPath, 'coverage/coverage-final.json')
  };

  return paths[tool] || null;
}

/**
 * Get coverage summary path for detected tool
 * @param {string} tool - Coverage tool type
 * @param {string} projectPath - Project root path
 * @returns {string|null} Coverage summary path
 */
function getCoverageSummaryPath(tool, projectPath) {
  const paths = {
    [COVERAGE_TOOLS.NYC]: path.join(projectPath, 'coverage/coverage-summary.json'),
    [COVERAGE_TOOLS.C8]: path.join(projectPath, 'coverage/coverage-summary.json'),
    [COVERAGE_TOOLS.JEST]: path.join(projectPath, 'coverage/coverage-summary.json'),
    [COVERAGE_TOOLS.VITEST]: path.join(projectPath, 'coverage/coverage-summary.json')
  };

  return paths[tool] || null;
}

module.exports = {
  detectCoverageTools,
  getCoverageReportPath,
  getCoverageSummaryPath,
  COVERAGE_TOOLS
};
