/**
 * Mocha Parser - Parse Mocha test output
 *
 * Extracts test results, failures, and metadata from Mocha spec reporter output.
 */

const {
  parseStackTrace,
  extractExpectedActual,
  extractTestCounts,
  extractDuration,
  cleanAnsiCodes,
  splitLines,
  normalizeTestName
} = require('./parser-utils');
const { generateTestId } = require('../utils/test-identifier');
const { logger } = require('../utils/logger');

/**
 * Parse Mocha test output
 * @param {string} output - Raw Mocha output
 * @returns {Object} Parsed test results
 */
function parse(output) {
  if (!output || typeof output !== 'string') {
    logger.warn('Invalid output provided to Mocha parser');
    return createEmptyResult();
  }

  // Clean ANSI codes
  const cleanOutput = cleanAnsiCodes(output);
  const lines = splitLines(cleanOutput);

  // Extract test counts
  const counts = extractTestCounts(cleanOutput, {
    passed: /(\d+)\s+passing/,
    failed: /(\d+)\s+failing/,
    skipped: /(\d+)\s+pending/,
    total: null // Will be calculated
  });

  // Extract duration (Mocha shows it in parentheses after passing count)
  const duration = extractDuration(cleanOutput, /(\d+)\s+passing\s*\(([\d.]+)\s*([a-z]+)?\)/i);

  // Extract failures
  const failures = extractFailures(cleanOutput, lines);

  const result = {
    framework: 'mocha',
    totalTests: counts.total,
    passedTests: counts.passed,
    failedTests: counts.failed,
    skippedTests: counts.skipped,
    failures,
    duration,
    rawOutput: output
  };

  logger.debug('Mocha output parsed', {
    totalTests: result.totalTests,
    passedTests: result.passedTests,
    failedTests: result.failedTests,
    failureCount: failures.length
  });

  return result;
}

/**
 * Extract failure details from Mocha output
 * @param {string} output - Clean output
 * @param {string[]} lines - Output split into lines
 * @returns {Array} Array of failure objects
 */
function extractFailures(output, lines) {
  const failures = [];
  const failureBlocks = splitIntoFailureBlocks(output);

  // Also need to extract suite context for each failure
  const suiteContext = extractSuiteContext(lines);

  for (const block of failureBlocks) {
    const failure = parseFailureBlock(block, suiteContext);
    if (failure) {
      failures.push(failure);
    }
  }

  return failures;
}

/**
 * Extract suite context (describe blocks) from output
 * @param {string[]} lines - Output lines
 * @returns {Object} Map of failure numbers to suite names
 */
function extractSuiteContext(lines) {
  const context = {};
  const suiteStack = [];
  let failureNumber = 1;

  for (const line of lines) {
    const trimmed = line.trim();

    // Suite names are indented and don't start with ✓ or numbers
    if (trimmed && !trimmed.match(/^[\d)✓]/)) {
      // Determine indentation level (Mocha uses 2 spaces per level)
      const indent = line.match(/^\s*/)[0].length;
      const level = Math.floor(indent / 2);

      // Adjust suite stack to current level
      suiteStack.length = level;
      suiteStack.push(trimmed);
    }

    // Failing tests are numbered like "1)"
    if (trimmed.match(/^\d+\)/)) {
      const currentSuite = suiteStack.length > 0 ? suiteStack[suiteStack.length - 1] : null;
      context[failureNumber] = currentSuite;
      failureNumber++;
    }
  }

  return context;
}

/**
 * Split output into individual failure blocks
 * @param {string} output - Clean output
 * @returns {string[]} Array of failure block strings
 */
function splitIntoFailureBlocks(output) {
  const blocks = [];

  // Mocha failures are numbered and appear after the test list
  // They start with "1)", "2)", etc.
  const lines = splitLines(output);
  let currentBlock = [];
  let inFailureSection = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Failure section starts after we see "X failing"
    if (trimmed.match(/\d+\s+failing/)) {
      inFailureSection = true;
      continue;
    }

    if (!inFailureSection) {
      continue;
    }

    // New failure block starts with "N)"
    if (trimmed.match(/^\d+\)/)) {
      if (currentBlock.length > 0) {
        blocks.push(currentBlock.join('\n'));
      }
      currentBlock = [line];
    } else if (currentBlock.length > 0) {
      currentBlock.push(line);
    }

    // Stop if we hit npm output or other non-test output
    if (trimmed.startsWith('npm') || trimmed.startsWith('Done in')) {
      break;
    }
  }

  // Add last block
  if (currentBlock.length > 0) {
    blocks.push(currentBlock.join('\n'));
  }

  return blocks;
}

/**
 * Parse a single failure block
 * @param {string} block - Failure block text
 * @param {Object} suiteContext - Suite context map
 * @returns {Object|null} Failure object or null
 */
function parseFailureBlock(block, suiteContext = {}) {
  if (!block || typeof block !== 'string') {
    return null;
  }

  const lines = splitLines(block);

  // First line: "1) Suite Name"
  const firstLine = lines[0].trim();
  const numberMatch = firstLine.match(/^(\d+)\)\s*(.+)/);

  if (!numberMatch) {
    logger.debug('Could not extract failure number from Mocha block');
    return null;
  }

  const failureNum = parseInt(numberMatch[1], 10);
  const testPath = numberMatch[2].trim();

  // Test path can be "Suite > Subsuite > test name" or just "test name"
  const pathParts = testPath.split(/\s+/).filter(p => p.trim());

  // The actual test name is usually the last part after suite names
  let testName = pathParts.join(' ');
  let suiteName = suiteContext[failureNum];

  // Build full hierarchical test name
  if (suiteName) {
    testName = `${suiteName} > ${testName}`;
  }

  testName = normalizeTestName(testName);

  // Extract error type and message (usually line 2)
  let errorMessage = '';
  let stackTraceStart = -1;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();

    // Stack trace starts with "at "
    if (line.startsWith('at ')) {
      stackTraceStart = i;
      break;
    }

    // Error lines (AssertionError, etc.)
    if (line) {
      errorMessage += (errorMessage ? '\n' : '') + line;
    }
  }

  // Extract stack trace
  const stackTraceLines = stackTraceStart >= 0 ? lines.slice(stackTraceStart) : [];
  const stackTrace = stackTraceLines.join('\n').trim();

  // Parse stack trace to get file and line
  const stackInfo = parseStackTrace(stackTrace);

  // Extract expected/actual values
  const { expected, actual } = extractExpectedActual(errorMessage);

  // Determine failure type
  const failureType = determineFailureType(errorMessage);

  const failure = {
    testName,
    filePath: stackInfo?.filePath || extractFilePathFromStackTrace(stackTrace),
    errorMessage,
    stackTrace,
    expected,
    actual,
    lineNumber: stackInfo?.line,
    column: stackInfo?.column,
    failureType
  };

  // Generate test ID
  if (failure.filePath && failure.testName) {
    failure.testId = generateTestId(failure.filePath, failure.testName);
  }

  return failure;
}

/**
 * Extract file path from stack trace
 * @param {string} stackTrace - Stack trace
 * @returns {string|null} File path or null
 */
function extractFilePathFromStackTrace(stackTrace) {
  if (!stackTrace) {
    return null;
  }

  // Look for test file in stack trace
  const match = stackTrace.match(/at\s+.*?\s+\((.+?\.(?:test|spec)\.[jt]sx?):\d+:\d+\)/);
  if (match) {
    return match[1];
  }

  // Alternative format
  const altMatch = stackTrace.match(/at\s+(.+?\.(?:test|spec)\.[jt]sx?):\d+:\d+/);
  if (altMatch) {
    return altMatch[1];
  }

  return null;
}

/**
 * Determine the type of failure from error message
 * @param {string} errorMessage - Error message
 * @returns {string} Failure type
 */
function determineFailureType(errorMessage) {
  if (!errorMessage) {
    return 'unknown';
  }

  if (errorMessage.includes('AssertionError') || errorMessage.includes('expected')) {
    return 'assertion';
  }

  if (errorMessage.includes('timeout') || errorMessage.includes('Timeout')) {
    return 'timeout';
  }

  if (errorMessage.includes('Cannot read propert') || errorMessage.includes('undefined')) {
    return 'runtime-error';
  }

  if (errorMessage.includes('stub') || errorMessage.includes('spy')) {
    return 'mock';
  }

  return 'assertion';
}

/**
 * Create empty result object
 * @returns {Object} Empty result
 */
function createEmptyResult() {
  return {
    framework: 'mocha',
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
 * Validate parsed result
 * @param {Object} result - Parsed result
 * @returns {boolean} True if valid
 */
function isValidResult(result) {
  return result &&
    typeof result.totalTests === 'number' &&
    typeof result.passedTests === 'number' &&
    typeof result.failedTests === 'number' &&
    Array.isArray(result.failures);
}

module.exports = {
  parse,
  extractFailures,
  parseFailureBlock,
  determineFailureType,
  isValidResult
};
