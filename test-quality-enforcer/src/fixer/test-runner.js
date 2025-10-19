/**
 * Test Runner - Execute individual tests and test suites
 *
 * Provides functionality to run single tests or full test suites,
 * parse results, and handle timeouts.
 */

const { spawn } = require('child_process');
const path = require('path');
const { logger } = require('../utils/logger');
const { readJsonFile, fileExists } = require('../utils/file-utils');
const { frameworkDetector } = require('../detection/framework-detector');
const { outputParserFactory } = require('../parsers/output-parser-factory');

/**
 * Execute a single test by ID
 * @param {string} testId - Test identifier (filePath::testName)
 * @param {string} projectPath - Path to project root
 * @param {Object} options - Execution options
 * @returns {Promise<Object>} Test execution result
 */
async function executeSingleTest(testId, projectPath, options = {}) {
  const { timeout = 30000 } = options;

  if (!testId || typeof testId !== 'string') {
    throw new Error('Test ID must be a non-empty string');
  }

  if (!testId.includes('::')) {
    throw new Error('Test ID must be in format "filePath::testName"');
  }

  const [filePath, testName] = testId.split('::');

  logger.debug('Executing single test', { testId, filePath, testName });

  try {
    // Detect framework
    const framework = await frameworkDetector.detectFromProject(projectPath);

    // Build command for single test execution
    const command = buildSingleTestCommand(framework, filePath, testName);

    // Execute test
    const output = await executeCommand(command, projectPath, timeout);

    // Parse output
    const parser = outputParserFactory.getParser(framework);
    const result = parser.parse(output);

    // Check if specific test passed
    const testPassed = isTestPassed(result, testName);

    logger.debug('Single test execution complete', {
      testId,
      passed: testPassed,
      totalTests: result.totalTests
    });

    return {
      testId,
      passed: testPassed,
      result,
      output
    };
  } catch (error) {
    logger.error('Failed to execute single test', {
      testId,
      error: error.message
    });
    throw new Error(`Failed to execute test ${testId}: ${error.message}`);
  }
}

/**
 * Execute full test suite
 * @param {string} projectPath - Path to project root
 * @param {Object} options - Execution options
 * @returns {Promise<Object>} Test suite execution result
 */
async function executeTestSuite(projectPath, options = {}) {
  const { timeout = 60000, coverage = false } = options;

  logger.debug('Executing test suite', { projectPath, coverage });

  try {
    // Detect framework
    const framework = await frameworkDetector.detectFromProject(projectPath);

    // Build command for full suite
    const command = buildSuiteCommand(framework, coverage);

    // Execute tests
    const output = await executeCommand(command, projectPath, timeout);

    // Parse output
    const parser = outputParserFactory.getParser(framework);
    const result = parser.parse(output);

    logger.info('Test suite execution complete', {
      framework,
      totalTests: result.totalTests,
      passed: result.passedTests,
      failed: result.failedTests
    });

    return {
      framework,
      result,
      output,
      allPassed: result.failedTests === 0
    };
  } catch (error) {
    logger.error('Failed to execute test suite', {
      error: error.message
    });
    throw new Error(`Failed to execute test suite: ${error.message}`);
  }
}

/**
 * Re-run tests after a fix attempt
 * @param {string[]} testIds - Array of test IDs to re-run
 * @param {string} projectPath - Path to project root
 * @param {Object} options - Execution options
 * @returns {Promise<Object>} Re-run results
 */
async function rerunTests(testIds, projectPath, options = {}) {
  const { timeout = 30000 } = options;

  if (!Array.isArray(testIds) || testIds.length === 0) {
    throw new Error('Test IDs must be a non-empty array');
  }

  logger.debug('Re-running tests', { count: testIds.length });

  const results = [];

  for (const testId of testIds) {
    try {
      const result = await executeSingleTest(testId, projectPath, { timeout });
      results.push(result);
    } catch (error) {
      logger.warn('Failed to re-run test', { testId, error: error.message });
      results.push({
        testId,
        passed: false,
        error: error.message
      });
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;

  logger.info('Re-run complete', {
    total: results.length,
    passed: passedCount,
    failed: failedCount
  });

  return {
    results,
    passedCount,
    failedCount,
    allPassed: failedCount === 0
  };
}

/**
 * Build command for executing a single test
 * @param {string} framework - Test framework
 * @param {string} filePath - Test file path
 * @param {string} testName - Test name
 * @returns {string} Command string
 * @private
 */
function buildSingleTestCommand(framework, filePath, testName) {
  const escapedTestName = escapeTestName(testName);

  switch (framework) {
    case 'jest':
      return `npx jest "${filePath}" -t "${escapedTestName}"`;

    case 'vitest':
      return `npx vitest run "${filePath}" -t "${escapedTestName}"`;

    case 'mocha':
      return `npx mocha "${filePath}" --grep "${escapedTestName}"`;

    default:
      throw new Error(`Unsupported framework: ${framework}`);
  }
}

/**
 * Build command for executing full test suite
 * @param {string} framework - Test framework
 * @param {boolean} coverage - Include coverage
 * @returns {string} Command string
 * @private
 */
function buildSuiteCommand(framework, coverage = false) {
  switch (framework) {
    case 'jest':
      return coverage ? 'npx jest --coverage' : 'npx jest';

    case 'vitest':
      return coverage ? 'npx vitest run --coverage' : 'npx vitest run';

    case 'mocha':
      // Mocha requires NYC for coverage
      return coverage ? 'npx nyc mocha' : 'npx mocha';

    default:
      throw new Error(`Unsupported framework: ${framework}`);
  }
}

/**
 * Execute a command and return output
 * @param {string} command - Command to execute
 * @param {string} cwd - Working directory
 * @param {number} timeout - Timeout in milliseconds
 * @returns {Promise<string>} Command output
 * @private
 */
function executeCommand(command, cwd, timeout) {
  return new Promise((resolve, reject) => {
    const [cmd, ...args] = command.split(' ').filter((s) => s.trim());

    logger.debug('Executing command', { command, cwd });

    const child = spawn(cmd, args, {
      cwd,
      shell: true,
      env: { ...process.env, CI: 'true', NO_COLOR: '1' }
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Command timed out after ${timeout}ms`));
    }, timeout);

    child.on('close', (code) => {
      clearTimeout(timer);

      const output = stdout + stderr;

      // Test commands may exit with non-zero code on test failures
      // This is expected, so we still return the output
      if (code !== 0) {
        logger.debug('Command exited with non-zero code', {
          code,
          hasOutput: output.length > 0
        });
      }

      resolve(output);
    });

    child.on('error', (error) => {
      clearTimeout(timer);
      reject(new Error(`Command execution failed: ${error.message}`));
    });
  });
}

/**
 * Check if a specific test passed in the result
 * @param {Object} result - Parsed test result
 * @param {string} testName - Test name to check
 * @returns {boolean} True if test passed
 * @private
 */
function isTestPassed(result, testName) {
  if (!result || !result.failures) {
    return false;
  }

  // If there are no failures, the test passed
  if (result.failures.length === 0 && result.failedTests === 0) {
    return true;
  }

  // Check if this specific test is in the failures list
  const failed = result.failures.some(
    (failure) =>
      failure.testName === testName ||
      failure.testName.includes(testName) ||
      testName.includes(failure.testName)
  );

  return !failed;
}

/**
 * Escape test name for command line
 * @param {string} testName - Test name
 * @returns {string} Escaped test name
 * @private
 */
function escapeTestName(testName) {
  // Escape special regex characters
  return testName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validate test execution result
 * @param {Object} result - Test result to validate
 * @returns {boolean} True if valid
 */
function isValidResult(result) {
  if (!result || typeof result !== 'object') {
    return false;
  }

  return (
    'testId' in result &&
    typeof result.passed === 'boolean' &&
    result.result &&
    typeof result.output === 'string'
  );
}

// Export singleton-like object
const testRunner = {
  executeSingleTest,
  executeTestSuite,
  rerunTests,
  isValidResult,
  // Exported for testing
  buildSingleTestCommand,
  buildSuiteCommand,
  escapeTestName,
  isTestPassed
};

module.exports = {
  testRunner,
  executeSingleTest,
  executeTestSuite,
  rerunTests,
  isValidResult,
  // Exported for testing
  buildSingleTestCommand,
  buildSuiteCommand,
  escapeTestName,
  isTestPassed
};
