/**
 * Output Parser Factory - Factory for selecting appropriate test output parser
 *
 * Determines which parser to use based on framework detection and provides
 * a unified interface for parsing test outputs.
 */

const jestParser = require('./jest-parser');
const vitestParser = require('./vitest-parser');
const mochaParser = require('./mocha-parser');
const genericParser = require('./generic-parser');
const { detectFrameworkFromOutput } = require('../detection/command-patterns');
const { logger } = require('../utils/logger');

/**
 * Parser registry mapping framework names to parser modules
 */
const PARSERS = {
  jest: jestParser,
  vitest: vitestParser,
  mocha: mochaParser,
  generic: genericParser,
  node: genericParser // Node.js test runner uses generic parser
};

/**
 * Get appropriate parser for a framework
 * @param {string} framework - Framework name
 * @returns {Object} Parser module
 */
function getParser(framework) {
  if (!framework || typeof framework !== 'string') {
    logger.warn('Invalid framework specified, using generic parser');
    return genericParser;
  }

  const normalizedFramework = framework.toLowerCase();
  const parser = PARSERS[normalizedFramework];

  if (!parser) {
    logger.warn(`Unknown framework "${framework}", using generic parser`);
    return genericParser;
  }

  logger.debug(`Selected parser for framework: ${normalizedFramework}`);
  return parser;
}

/**
 * Parse test output using auto-detected framework parser
 * @param {string} output - Test output to parse
 * @param {string} framework - Known framework (optional)
 * @returns {Object} Parsed test results
 */
function parse(output, framework = null) {
  if (!output || typeof output !== 'string') {
    logger.error('Invalid output provided to parser factory');
    return createEmptyResult();
  }

  // If framework is not specified, try to detect it from output
  let detectedFramework = framework;

  if (!detectedFramework) {
    detectedFramework = detectFrameworkFromOutput(output);
    logger.debug('Framework detected from output', { framework: detectedFramework });
  }

  // Get appropriate parser
  const parser = getParser(detectedFramework || 'generic');

  // Parse the output
  try {
    const result = parser.parse(output);

    // Validate result
    if (!parser.isValidResult || parser.isValidResult(result)) {
      logger.info('Test output parsed successfully', {
        framework: result.framework,
        totalTests: result.totalTests,
        failures: result.failures?.length || 0
      });
      return result;
    } else {
      logger.error('Parser returned invalid result, using generic parser');
      return genericParser.parse(output);
    }
  } catch (error) {
    logger.error('Error parsing test output', {
      framework: detectedFramework,
      error: error.message
    });

    // Fallback to generic parser
    try {
      return genericParser.parse(output);
    } catch (fallbackError) {
      logger.error('Generic parser also failed', {
        error: fallbackError.message
      });
      return createEmptyResult();
    }
  }
}

/**
 * Parse test output with explicit framework
 * @param {string} output - Test output
 * @param {string} framework - Framework name
 * @returns {Object} Parsed results
 */
function parseWithFramework(output, framework) {
  return parse(output, framework);
}

/**
 * Get list of supported frameworks
 * @returns {string[]} Array of framework names
 */
function getSupportedFrameworks() {
  return Object.keys(PARSERS).filter(f => f !== 'generic');
}

/**
 * Check if a framework is supported
 * @param {string} framework - Framework name
 * @returns {boolean} True if supported
 */
function isFrameworkSupported(framework) {
  if (!framework || typeof framework !== 'string') {
    return false;
  }

  return framework.toLowerCase() in PARSERS;
}

/**
 * Create an empty result object
 * @returns {Object} Empty result
 */
function createEmptyResult() {
  return {
    framework: 'unknown',
    totalTests: 0,
    passedTests: 0,
    failedTests: 0,
    skippedTests: 0,
    failures: [],
    duration: 0,
    rawOutput: ''
  };
}

/**
 * Validate a parsed result structure
 * @param {Object} result - Result to validate
 * @returns {boolean} True if valid
 */
function isValidResult(result) {
  if (!result || typeof result !== 'object') {
    return false;
  }

  const requiredFields = [
    'framework',
    'totalTests',
    'passedTests',
    'failedTests',
    'failures'
  ];

  for (const field of requiredFields) {
    if (!(field in result)) {
      return false;
    }
  }

  // Type checks
  if (typeof result.framework !== 'string') {
    return false;
  }

  if (typeof result.totalTests !== 'number' ||
      typeof result.passedTests !== 'number' ||
      typeof result.failedTests !== 'number') {
    return false;
  }

  if (!Array.isArray(result.failures)) {
    return false;
  }

  // Validate each failure object
  for (const failure of result.failures) {
    if (!isValidFailure(failure)) {
      return false;
    }
  }

  return true;
}

/**
 * Validate a failure object
 * @param {Object} failure - Failure object to validate
 * @returns {boolean} True if valid
 */
function isValidFailure(failure) {
  if (!failure || typeof failure !== 'object') {
    return false;
  }

  const requiredFields = ['testName', 'filePath', 'errorMessage'];

  for (const field of requiredFields) {
    if (!(field in failure) || typeof failure[field] !== 'string') {
      return false;
    }
  }

  return true;
}

/**
 * Get parser metadata
 * @param {string} framework - Framework name
 * @returns {Object} Parser metadata
 */
function getParserMetadata(framework) {
  const metadata = {
    jest: {
      name: 'Jest Parser',
      version: '1.0.0',
      supports: ['snapshots', 'async', 'mocks'],
      accuracy: 'high'
    },
    vitest: {
      name: 'Vitest Parser',
      version: '1.0.0',
      supports: ['snapshots', 'async', 'mocks'],
      accuracy: 'high'
    },
    mocha: {
      name: 'Mocha Parser',
      version: '1.0.0',
      supports: ['async', 'hooks'],
      accuracy: 'high'
    },
    generic: {
      name: 'Generic Parser',
      version: '1.0.0',
      supports: ['basic'],
      accuracy: 'medium'
    }
  };

  const normalizedFramework = framework?.toLowerCase() || 'generic';
  return metadata[normalizedFramework] || metadata.generic;
}

module.exports = {
  parse,
  parseWithFramework,
  getParser,
  getSupportedFrameworks,
  isFrameworkSupported,
  isValidResult,
  isValidFailure,
  getParserMetadata,
  createEmptyResult
};
