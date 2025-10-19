/**
 * Test Analyzer - Analyze test code structure and purpose using AST
 *
 * Provides functionality to read test files, parse them with AST,
 * analyze test purpose, and read related source files.
 */

const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const { readFile, fileExists } = require('../utils/file-utils');
const { logger } = require('../utils/logger');

/**
 * Read and parse a test file
 * @param {string} testFilePath - Path to test file
 * @returns {Promise<Object>} Parsed test file data
 */
async function readTestFile(testFilePath) {
  if (!testFilePath || typeof testFilePath !== 'string') {
    throw new Error('Test file path must be a non-empty string');
  }

  logger.debug('Reading test file', { path: testFilePath });

  try {
    const exists = await fileExists(testFilePath);
    if (!exists) {
      throw new Error(`Test file not found: ${testFilePath}`);
    }

    const content = await readFile(testFilePath);
    const ast = parseTestCode(content);

    return {
      filePath: testFilePath,
      content,
      ast,
      fileName: path.basename(testFilePath)
    };
  } catch (error) {
    logger.error('Failed to read test file', {
      path: testFilePath,
      error: error.message
    });
    throw new Error(`Failed to read test file ${testFilePath}: ${error.message}`);
  }
}

/**
 * Parse test code into AST
 * @param {string} code - Test code
 * @returns {Object} AST
 */
function parseTestCode(code) {
  if (!code || typeof code !== 'string') {
    throw new Error('Code must be a non-empty string');
  }

  try {
    return parser.parse(code, {
      sourceType: 'module',
      plugins: [
        'jsx',
        'typescript',
        'classProperties',
        'dynamicImport',
        'objectRestSpread'
      ]
    });
  } catch (error) {
    logger.error('Failed to parse test code', { error: error.message });
    throw new Error(`Failed to parse test code: ${error.message}`);
  }
}

/**
 * Extract test purpose from test code
 * @param {string} testFilePath - Path to test file
 * @param {string} testName - Name of test to analyze
 * @returns {Promise<Object>} Test purpose analysis
 */
async function extractTestPurpose(testFilePath, testName) {
  if (!testFilePath || !testName) {
    throw new Error('Test file path and test name are required');
  }

  logger.debug('Extracting test purpose', { testFilePath, testName });

  try {
    const testFileData = await readTestFile(testFilePath);
    const testInfo = findTestInAST(testFileData.ast, testName);

    if (!testInfo) {
      logger.warn('Test not found in AST', { testName });
      return {
        testName,
        purpose: 'unknown',
        assertions: [],
        async: false,
        setup: [],
        cleanup: []
      };
    }

    const analysis = analyzeTestFunction(testInfo);

    logger.debug('Test purpose extracted', {
      testName,
      purpose: analysis.purpose,
      assertionCount: analysis.assertions.length
    });

    return {
      testName,
      ...analysis,
      sourceCode: testFileData.content.substring(
        testInfo.start,
        testInfo.end
      )
    };
  } catch (error) {
    logger.error('Failed to extract test purpose', {
      testFilePath,
      testName,
      error: error.message
    });
    throw error;
  }
}

/**
 * Read related source file for a test file
 * @param {string} testFilePath - Path to test file
 * @returns {Promise<Object|null>} Source file data or null if not found
 */
async function readRelatedSourceFile(testFilePath) {
  if (!testFilePath || typeof testFilePath !== 'string') {
    throw new Error('Test file path must be a non-empty string');
  }

  logger.debug('Finding related source file', { testFilePath });

  try {
    const sourceFilePath = inferSourceFilePath(testFilePath);

    if (!sourceFilePath) {
      logger.debug('Could not infer source file path', { testFilePath });
      return null;
    }

    const exists = await fileExists(sourceFilePath);
    if (!exists) {
      logger.debug('Source file does not exist', { sourceFilePath });
      return null;
    }

    const content = await readFile(sourceFilePath);
    const ast = parseTestCode(content); // Can use same parser for JS files

    logger.debug('Related source file found', { sourceFilePath });

    return {
      filePath: sourceFilePath,
      content,
      ast,
      fileName: path.basename(sourceFilePath)
    };
  } catch (error) {
    logger.warn('Failed to read related source file', {
      testFilePath,
      error: error.message
    });
    return null;
  }
}

/**
 * Infer source file path from test file path
 * @param {string} testFilePath - Test file path
 * @returns {string|null} Inferred source file path or null
 * @private
 */
function inferSourceFilePath(testFilePath) {
  // Remove .test or .spec from filename
  let sourcePath = testFilePath
    .replace(/\.test\.(js|ts|jsx|tsx)$/, '.$1')
    .replace(/\.spec\.(js|ts|jsx|tsx)$/, '.$1');

  // If test is in __tests__ directory, look in parent
  if (testFilePath.includes('__tests__')) {
    sourcePath = sourcePath.replace('/__tests__/', '/');
  }

  // If test is in tests directory, look in src
  if (testFilePath.includes('/tests/')) {
    sourcePath = sourcePath.replace('/tests/', '/src/');
  }

  return sourcePath !== testFilePath ? sourcePath : null;
}

/**
 * Find test function in AST by test name
 * @param {Object} ast - AST
 * @param {string} testName - Test name
 * @returns {Object|null} Test function node or null
 * @private
 */
function findTestInAST(ast, testName) {
  let testInfo = null;

  traverse(ast, {
    CallExpression(path) {
      const { node } = path;

      // Check for test(), it(), describe()
      if (
        node.callee.type === 'Identifier' &&
        ['test', 'it'].includes(node.callee.name)
      ) {
        const firstArg = node.arguments[0];

        // Check if test name matches
        if (
          firstArg &&
          firstArg.type === 'StringLiteral' &&
          (firstArg.value === testName ||
            firstArg.value.includes(testName) ||
            testName.includes(firstArg.value))
        ) {
          testInfo = {
            node,
            name: firstArg.value,
            start: node.start,
            end: node.end,
            callback: node.arguments[1]
          };
        }
      }
    }
  });

  return testInfo;
}

/**
 * Analyze test function to extract purpose and structure
 * @param {Object} testInfo - Test information from AST
 * @returns {Object} Analysis result
 * @private
 */
function analyzeTestFunction(testInfo) {
  const assertions = [];
  const setup = [];
  const cleanup = [];
  let isAsync = false;
  let purpose = 'unknown';

  if (!testInfo.callback) {
    return { purpose, assertions, async: isAsync, setup, cleanup };
  }

  // Check if test is async
  if (
    testInfo.callback.async ||
    (testInfo.callback.type === 'ArrowFunctionExpression' &&
      testInfo.callback.async)
  ) {
    isAsync = true;
  }

  // Traverse test body
  traverse(testInfo.node, {
    CallExpression(path) {
      const { node } = path;

      // Detect assertions (expect calls)
      if (
        node.callee.type === 'MemberExpression' &&
        node.callee.object.type === 'CallExpression' &&
        node.callee.object.callee.name === 'expect'
      ) {
        assertions.push({
          type: node.callee.property.name,
          line: node.loc ? node.loc.start.line : null
        });
      }

      // Detect setup (beforeEach, beforeAll)
      if (
        node.callee.type === 'Identifier' &&
        ['beforeEach', 'beforeAll'].includes(node.callee.name)
      ) {
        setup.push(node.callee.name);
      }

      // Detect cleanup (afterEach, afterAll)
      if (
        node.callee.type === 'Identifier' &&
        ['afterEach', 'afterAll'].includes(node.callee.name)
      ) {
        cleanup.push(node.callee.name);
      }
    }
  });

  // Infer purpose from test name and assertions
  if (testInfo.name.toLowerCase().includes('error')) {
    purpose = 'error-handling';
  } else if (testInfo.name.toLowerCase().includes('null')) {
    purpose = 'null-handling';
  } else if (testInfo.name.toLowerCase().includes('edge')) {
    purpose = 'edge-case';
  } else if (assertions.length > 0) {
    purpose = 'behavior-validation';
  }

  return {
    purpose,
    assertions,
    async: isAsync,
    setup,
    cleanup
  };
}

/**
 * Extract all tests from a test file
 * @param {string} testFilePath - Path to test file
 * @returns {Promise<Array>} Array of test information
 */
async function extractAllTests(testFilePath) {
  logger.debug('Extracting all tests', { testFilePath });

  try {
    const testFileData = await readTestFile(testFilePath);
    const tests = [];

    traverse(testFileData.ast, {
      CallExpression(path) {
        const { node } = path;

        if (
          node.callee.type === 'Identifier' &&
          ['test', 'it'].includes(node.callee.name)
        ) {
          const firstArg = node.arguments[0];

          if (firstArg && firstArg.type === 'StringLiteral') {
            tests.push({
              name: firstArg.value,
              start: node.start,
              end: node.end,
              async:
                node.arguments[1] && node.arguments[1].async ? true : false
            });
          }
        }
      }
    });

    logger.debug('All tests extracted', {
      testFilePath,
      count: tests.length
    });

    return tests;
  } catch (error) {
    logger.error('Failed to extract all tests', {
      testFilePath,
      error: error.message
    });
    throw error;
  }
}

/**
 * Analyze test dependencies (imports, requires)
 * @param {string} testFilePath - Path to test file
 * @returns {Promise<Object>} Dependencies analysis
 */
async function analyzeTestDependencies(testFilePath) {
  logger.debug('Analyzing test dependencies', { testFilePath });

  try {
    const testFileData = await readTestFile(testFilePath);
    const dependencies = {
      imports: [],
      requires: [],
      mocks: []
    };

    traverse(testFileData.ast, {
      ImportDeclaration(path) {
        dependencies.imports.push({
          source: path.node.source.value,
          specifiers: path.node.specifiers.map((s) => s.local.name)
        });
      },
      CallExpression(path) {
        const { node } = path;

        // Detect require() calls
        if (node.callee.name === 'require') {
          const arg = node.arguments[0];
          if (arg && arg.type === 'StringLiteral') {
            dependencies.requires.push(arg.value);
          }
        }

        // Detect jest.mock() calls
        if (
          node.callee.type === 'MemberExpression' &&
          node.callee.object.name === 'jest' &&
          node.callee.property.name === 'mock'
        ) {
          const arg = node.arguments[0];
          if (arg && arg.type === 'StringLiteral') {
            dependencies.mocks.push(arg.value);
          }
        }
      }
    });

    return dependencies;
  } catch (error) {
    logger.error('Failed to analyze test dependencies', {
      testFilePath,
      error: error.message
    });
    throw error;
  }
}

module.exports = {
  readTestFile,
  parseTestCode,
  extractTestPurpose,
  readRelatedSourceFile,
  extractAllTests,
  analyzeTestDependencies,
  // Exported for testing
  inferSourceFilePath,
  findTestInAST,
  analyzeTestFunction
};
