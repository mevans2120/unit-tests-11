/**
 * Vitest Parser - Parse Vitest test output
 *
 * Extracts test results, failures, and metadata from Vitest CLI output.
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
 * Parse Vitest test output
 * @param {string} output - Raw Vitest output
 * @returns {Object} Parsed test results
 */
function parse(output) {
  if (!output || typeof output !== 'string') {
    logger.warn('Invalid output provided to Vitest parser');
    return createEmptyResult();
  }

  // Clean ANSI codes
  const cleanOutput = cleanAnsiCodes(output);
  const lines = splitLines(cleanOutput);

  // Extract test counts
  const counts = extractTestCounts(cleanOutput, {
    passed: /Tests\s+(\d+)\s+passed/,
    failed: /(\d+)\s+failed/,
    skipped: /(\d+)\s+skipped/,
    total: null // Will be calculated
  });

  // Extract duration
  const duration = extractDuration(cleanOutput, /Duration\s+([\d.]+)\s*([a-z]+)?/i);

  // Extract failures
  const failures = extractFailures(cleanOutput, lines);

  const result = {
    framework: 'vitest',
    totalTests: counts.total,
    passedTests: counts.passed,
    failedTests: counts.failed,
    skippedTests: counts.skipped,
    failures,
    duration,
    rawOutput: output
  };

  logger.debug('Vitest output parsed', {
    totalTests: result.totalTests,
    passedTests: result.passedTests,
    failedTests: result.failedTests,
    failureCount: failures.length
  });

  return result;
}

/**
 * Extract failure details from Vitest output
 * @param {string} output - Clean output
 * @param {string[]} lines - Output split into lines
 * @returns {Array} Array of failure objects
 */
function extractFailures(output, lines) {
  const failures = [];
  const failureBlocks = splitIntoFailureBlocks(output);

  for (const block of failureBlocks) {
    const failure = parseFailureBlock(block);
    if (failure) {
      failures.push(failure);
    }
  }

  return failures;
}

/**
 * Split output into individual failure blocks
 * @param {string} output - Clean output
 * @returns {string[]} Array of failure block strings
 */
function splitIntoFailureBlocks(output) {
  const blocks = [];

  // Vitest failures are marked with FAIL and separated by horizontal lines
  const separator = /^[─⎯-]{20,}/;

  const lines = splitLines(output);
  let currentBlock = [];
  let inFailureBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if this is a separator line
    if (separator.test(line.trim())) {
      if (currentBlock.length > 0 && inFailureBlock) {
        blocks.push(currentBlock.join('\n'));
        currentBlock = [];
        inFailureBlock = false;
      }
      continue;
    }

    // Check if this starts a failure block
    if (line.trim().startsWith('FAIL') || line.trim().startsWith('❌')) {
      inFailureBlock = true;
      currentBlock = [line];
    } else if (inFailureBlock) {
      currentBlock.push(line);

      // Check if we're at the end of the block (before next separator or summary)
      if (i < lines.length - 1) {
        const nextLine = lines[i + 1];
        if (separator.test(nextLine.trim()) ||
            nextLine.trim().startsWith('Test Files') ||
            nextLine.trim().startsWith('Tests')) {
          blocks.push(currentBlock.join('\n'));
          currentBlock = [];
          inFailureBlock = false;
        }
      }
    }
  }

  // Add last block if exists
  if (currentBlock.length > 0 && inFailureBlock) {
    blocks.push(currentBlock.join('\n'));
  }

  return blocks;
}

/**
 * Parse a single failure block
 * @param {string} block - Failure block text
 * @returns {Object|null} Failure object or null
 */
function parseFailureBlock(block) {
  if (!block || typeof block !== 'string') {
    return null;
  }

  const lines = splitLines(block);

  // First line should be "FAIL  path/to/file.test.js > Suite > test name"
  const firstLine = lines[0];
  const failMatch = firstLine.match(/FAIL\s+(.+?)\s+>\s+(.+)/);

  let filePath = null;
  let testName = null;

  if (failMatch) {
    filePath = failMatch[1].trim();
    testName = normalizeTestName(failMatch[2]);
  } else {
    // Try alternative format
    const altMatch = firstLine.match(/FAIL\s+(.+)/);
    if (altMatch) {
      const parts = altMatch[1].split('>').map(p => p.trim());
      if (parts.length > 0) {
        filePath = parts[0];
        testName = parts.length > 1 ? normalizeTestName(parts.slice(1).join(' > ')) : 'unknown';
      }
    }
  }

  if (!testName) {
    logger.debug('Could not extract test name from Vitest failure block');
    return null;
  }

  // Extract error message
  const errorLines = [];
  let stackTraceStart = -1;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();

    // Stack trace in Vitest starts with ❯ or line numbers
    if (line.startsWith('❯') || line.match(/^\d+\|/)) {
      stackTraceStart = i;
      break;
    }

    // Error type lines (AssertionError, etc.)
    if (line && !line.startsWith('⎯') && !line.startsWith('─')) {
      errorLines.push(line);
    }
  }

  const errorMessage = errorLines.join('\n').trim();

  // Extract stack trace
  const stackTraceLines = stackTraceStart >= 0 ? lines.slice(stackTraceStart) : [];
  const stackTrace = stackTraceLines.join('\n').trim();

  // Parse stack trace to get line number
  const stackInfo = parseStackTrace(stackTrace);

  // If we got a better file path from stack trace, use it
  if (stackInfo?.filePath) {
    filePath = stackInfo.filePath;
  }

  // Extract expected/actual values
  const { expected, actual } = extractExpectedActual(errorMessage);

  // Determine failure type
  const failureType = determineFailureType(errorMessage);

  const failure = {
    testName,
    filePath,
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

  if (errorMessage.includes('snapshot')) {
    return 'snapshot';
  }

  if (errorMessage.includes('timeout') || errorMessage.includes('timed out')) {
    return 'timeout';
  }

  if (errorMessage.includes('Cannot read propert') || errorMessage.includes('undefined')) {
    return 'runtime-error';
  }

  if (errorMessage.includes('mock')) {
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
    framework: 'vitest',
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
