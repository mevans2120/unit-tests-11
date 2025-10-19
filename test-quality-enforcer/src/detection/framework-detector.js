/**
 * Framework Detector - Identifies test framework from package.json and other sources
 *
 * Detects which test framework is being used (Jest, Vitest, Mocha, etc.)
 * by analyzing package.json, command patterns, and output.
 */

const fs = require('fs').promises;
const path = require('path');
const {
  detectFrameworkFromCommand,
  detectFrameworkFromOutput
} = require('./command-patterns');
const { logger } = require('../utils/logger');

/**
 * Framework priority order for disambiguation
 * When multiple frameworks are detected, use this order
 */
const FRAMEWORK_PRIORITY = ['jest', 'vitest', 'mocha', 'node'];

/**
 * Detect framework from package.json
 * @param {string} projectPath - Path to project root
 * @returns {Promise<string|null>} Framework name or null
 */
async function detectFrameworkFromPackageJson(projectPath) {
  try {
    const packageJsonPath = path.join(projectPath, 'package.json');
    const content = await fs.readFile(packageJsonPath, 'utf-8');
    const packageJson = JSON.parse(content);

    const frameworks = [];

    // Check devDependencies
    if (packageJson.devDependencies) {
      if (packageJson.devDependencies.jest) {
        frameworks.push('jest');
      }
      if (packageJson.devDependencies.vitest) {
        frameworks.push('vitest');
      }
      if (packageJson.devDependencies.mocha) {
        frameworks.push('mocha');
      }
    }

    // Check dependencies (less common but possible)
    if (packageJson.dependencies) {
      if (packageJson.dependencies.jest && !frameworks.includes('jest')) {
        frameworks.push('jest');
      }
      if (packageJson.dependencies.vitest && !frameworks.includes('vitest')) {
        frameworks.push('vitest');
      }
      if (packageJson.dependencies.mocha && !frameworks.includes('mocha')) {
        frameworks.push('mocha');
      }
    }

    // Check for test script hints
    if (packageJson.scripts && packageJson.scripts.test) {
      const testScript = packageJson.scripts.test;
      const scriptFramework = detectFrameworkFromCommand(testScript);
      if (scriptFramework && !frameworks.includes(scriptFramework)) {
        frameworks.push(scriptFramework);
      }
    }

    if (frameworks.length === 0) {
      logger.debug('No framework detected from package.json', { projectPath });
      return null;
    }

    // If multiple frameworks, use priority order
    if (frameworks.length > 1) {
      const prioritized = FRAMEWORK_PRIORITY.find(f => frameworks.includes(f));
      logger.debug('Multiple frameworks detected, using priority', {
        frameworks,
        selected: prioritized
      });
      return prioritized || frameworks[0];
    }

    logger.debug('Framework detected from package.json', {
      framework: frameworks[0],
      projectPath
    });

    return frameworks[0];
  } catch (error) {
    logger.debug('Error reading package.json', {
      projectPath,
      error: error.message
    });
    return null;
  }
}

/**
 * Detect framework from config files
 * @param {string} projectPath - Path to project root
 * @returns {Promise<string|null>} Framework name or null
 */
async function detectFrameworkFromConfigFiles(projectPath) {
  const configFiles = {
    jest: ['jest.config.js', 'jest.config.ts', 'jest.config.json', 'jest.config.mjs'],
    vitest: ['vitest.config.js', 'vitest.config.ts', 'vite.config.js', 'vite.config.ts'],
    mocha: ['.mocharc.json', '.mocharc.js', '.mocharc.yaml', '.mocharc.yml', 'mocha.opts']
  };

  try {
    for (const [framework, files] of Object.entries(configFiles)) {
      for (const file of files) {
        try {
          const configPath = path.join(projectPath, file);
          await fs.access(configPath);
          logger.debug('Framework config file found', {
            framework,
            configFile: file,
            projectPath
          });
          return framework;
        } catch {
          // File doesn't exist, continue
        }
      }
    }

    logger.debug('No framework config files found', { projectPath });
    return null;
  } catch (error) {
    logger.debug('Error checking config files', {
      projectPath,
      error: error.message
    });
    return null;
  }
}

/**
 * Detect framework using multiple strategies with fallback
 * @param {Object} options - Detection options
 * @param {string} options.projectPath - Path to project root
 * @param {string} options.command - Test command (optional)
 * @param {string} options.output - Test output (optional)
 * @returns {Promise<string>} Framework name (defaults to 'jest' if not detected)
 */
async function detectFramework(options = {}) {
  const { projectPath, command, output } = options;

  const detectionSources = [];

  // Strategy 1: Detect from command (highest priority if available)
  if (command) {
    const commandFramework = detectFrameworkFromCommand(command);
    if (commandFramework) {
      detectionSources.push({
        source: 'command',
        framework: commandFramework,
        priority: 1
      });
    }
  }

  // Strategy 2: Detect from package.json
  if (projectPath) {
    const packageFramework = await detectFrameworkFromPackageJson(projectPath);
    if (packageFramework) {
      detectionSources.push({
        source: 'package.json',
        framework: packageFramework,
        priority: 2
      });
    }
  }

  // Strategy 3: Detect from config files
  if (projectPath) {
    const configFramework = await detectFrameworkFromConfigFiles(projectPath);
    if (configFramework) {
      detectionSources.push({
        source: 'config',
        framework: configFramework,
        priority: 2
      });
    }
  }

  // Strategy 4: Detect from output (lowest priority)
  if (output) {
    const outputFramework = detectFrameworkFromOutput(output);
    if (outputFramework) {
      detectionSources.push({
        source: 'output',
        framework: outputFramework,
        priority: 3
      });
    }
  }

  // No framework detected
  if (detectionSources.length === 0) {
    logger.warn('No framework detected, defaulting to jest');
    return 'jest'; // Default fallback
  }

  // Sort by priority and use first
  detectionSources.sort((a, b) => a.priority - b.priority);

  const selected = detectionSources[0];

  logger.info('Framework detected', {
    framework: selected.framework,
    source: selected.source,
    allSources: detectionSources.map(s => `${s.framework} (${s.source})`)
  });

  return selected.framework;
}

/**
 * Validate if a framework is supported
 * @param {string} framework - Framework name to validate
 * @returns {boolean} True if framework is supported
 */
function isSupportedFramework(framework) {
  const supported = ['jest', 'vitest', 'mocha', 'node'];
  return supported.includes(framework);
}

/**
 * Get framework metadata
 * @param {string} framework - Framework name
 * @returns {Object} Framework metadata
 */
function getFrameworkMetadata(framework) {
  const metadata = {
    jest: {
      name: 'Jest',
      configFiles: ['jest.config.js', 'jest.config.ts', 'jest.config.json'],
      packageName: 'jest',
      supportsSnapshots: true,
      supportsWatch: true,
      supportsCoverage: true
    },
    vitest: {
      name: 'Vitest',
      configFiles: ['vitest.config.js', 'vitest.config.ts', 'vite.config.js'],
      packageName: 'vitest',
      supportsSnapshots: true,
      supportsWatch: true,
      supportsCoverage: true
    },
    mocha: {
      name: 'Mocha',
      configFiles: ['.mocharc.json', '.mocharc.js', 'mocha.opts'],
      packageName: 'mocha',
      supportsSnapshots: false,
      supportsWatch: true,
      supportsCoverage: false // Requires external tool like nyc
    },
    node: {
      name: 'Node.js Test Runner',
      configFiles: [],
      packageName: 'node',
      supportsSnapshots: false,
      supportsWatch: true,
      supportsCoverage: false
    }
  };

  return metadata[framework] || {
    name: 'Unknown',
    configFiles: [],
    packageName: framework,
    supportsSnapshots: false,
    supportsWatch: false,
    supportsCoverage: false
  };
}

module.exports = {
  detectFramework,
  detectFrameworkFromPackageJson,
  detectFrameworkFromConfigFiles,
  isSupportedFramework,
  getFrameworkMetadata,
  FRAMEWORK_PRIORITY
};
