/**
 * Generic Parser - Fallback parser for unknown test frameworks
 *
 * Provides best-effort parsing for test outputs that don't match
 * known frameworks (Jest, Vitest, Mocha).
 */

const {
  parseStackTrace,
  extractExpectedActual,
  cleanAnsiCodes,
  splitLines,
  extractFilePath,
  normalizeTestName,
  allTestsPassed
} = require('./parser-utils');
const { generateTestId } = require('../utils/test-identifier');
const { logger } = require('../utils/logger');

/**
 * Parse generic test output
 * @param {string} output - Raw test output
 * @returns {Object} Parsed test results
 */
function parse(output) {
  if (!output || typeof output !== 'string') {
    logger.warn('Invalid output provided to generic parser');
    return createEmptyResult();
  }

  // Clean ANSI codes
  const cleanOutput = cleanAnsiCodes(output);
  const lines = splitLines(cleanOutput);

  // Try to extract basic counts
  const counts = extractBasicCounts(cleanOutput);

  // Try to extract failures
  const failures = extractFailures(cleanOutput, lines);

  // Try to extract duration
  const duration = extractGenericDuration(cleanOutput);

  const result = {
    framework: 'generic',
    totalTests: counts.total,
    passedTests: counts.passed,
    failedTests: counts.failed || failures.length,
    skippedTests: counts.skipped,
    failures,
    duration,
    rawOutput: output
  };

  // Recalculate total if needed
  if (result.totalTests === 0 && (result.passedTests > 0 || result.failedTests > 0)) {
    result.totalTests = result.passedTests + result.failedTests + result.skippedTests;
  }

  logger.debug('Generic parser output parsed', {
    totalTests: result.totalTests,
    passedTests: result.passedTests,
    failedTests: result.failedTests,
    failureCount: failures.length
  });

  return result;
}

/**
 * Extract basic test counts from output
 * @param {string} output - Clean output
 * @returns {Object} Test counts
 */
function extractBasicCounts(output) {
  const counts = {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0
  };

  // Common patterns for test counts
  const patterns = [
    { type: 'passed', regex: /(\d+)\s+(?:passed|passing|ok|success)/i },
    { type: 'failed', regex: /(\d+)\s+(?:failed|failing|error)/i },
    { type: 'skipped', regex: /(\d+)\s+(?:skipped|pending|ignored)/i },
    { type: 'total', regex: /(\d+)\s+total/i }
  ];

  for (const { type, regex } of patterns) {
    const match = output.match(regex);
    if (match) {
      counts[type] = parseInt(match[1], 10) || 0;
    }
  }

  return counts;
}

/**
 * Extract failures from generic output
 * @param {string} output - Clean output
 * @param {string[]} lines - Output lines
 * @returns {Array} Array of failure objects
 */
function extractFailures(output, lines) {
  // If all tests passed, return empty array
  if (allTestsPassed(output)) {
    return [];
  }

  const failures = [];

  // Try to find error/failure blocks
  const errorBlocks = findErrorBlocks(lines);

  for (const block of errorBlocks) {
    const failure = parseErrorBlock(block);
    if (failure) {
      failures.push(failure);
    }
  }

  // If we couldn't find structured failures but output contains errors
  if (failures.length === 0 && containsErrors(output)) {
    // Create a generic failure
    const genericFailure = createGenericFailure(output);
    if (genericFailure) {
      failures.push(genericFailure);
    }
  }

  return failures;
}

/**
 * Find error blocks in output
 * @param {string[]} lines - Output lines
 * @returns {string[]} Array of error block strings
 */
function findErrorBlocks(lines) {
  const blocks = [];
  let currentBlock = [];
  let inErrorBlock = false;

  const errorIndicators = [
    /error:/i,
    /fail/i,
    /✕/,
    /✖/,
    /❌/,
    /AssertionError/,
    /TypeError/,
    /ReferenceError/
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Check if this line indicates an error
    const isErrorLine = errorIndicators.some(pattern => pattern.test(trimmed));

    if (isErrorLine && !inErrorBlock) {
      inErrorBlock = true;
      currentBlock = [line];
    } else if (inErrorBlock) {
      // Continue block until we hit an empty line or next error
      if (trimmed === '') {
        // Check if next non-empty line is another error
        let foundNextError = false;
        for (let j = i + 1; j < lines.length && j < i + 5; j++) {
          if (lines[j].trim()) {
            foundNextError = errorIndicators.some(pattern => pattern.test(lines[j]));
            break;
          }
        }

        if (foundNextError || currentBlock.length > 10) {
          blocks.push(currentBlock.join('\n'));
          currentBlock = [];
          inErrorBlock = false;
        } else {
          currentBlock.push(line);
        }
      } else {
        currentBlock.push(line);
      }
    }
  }

  // Add last block
  if (currentBlock.length > 0) {
    blocks.push(currentBlock.join('\n'));
  }

  return blocks;
}

/**
 * Parse an error block
 * @param {string} block - Error block text
 * @returns {Object|null} Failure object or null
 */
function parseErrorBlock(block) {
  if (!block) {
    return null;
  }

  const lines = splitLines(block);

  // Try to extract test name from first few lines
  let testName = 'unknown test';
  for (const line of lines.slice(0, 3)) {
    const trimmed = line.trim();
    // Look for quoted strings or test-like names
    const quoteMatch = trimmed.match(/["'](.+?)["']/);
    if (quoteMatch) {
      testName = normalizeTestName(quoteMatch[1]);
      break;
    }

    // Look for "should" or "it" patterns
    const shouldMatch = trimmed.match(/(?:should|it|test)\s+(.+?)(?:\s+[-:]|$)/i);
    if (shouldMatch) {
      testName = normalizeTestName(shouldMatch[1]);
      break;
    }
  }

  // Extract error message (first line or lines before stack trace)
  const errorLines = [];
  let stackTraceStart = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('at ') || line.match(/^\s+at\s+/)) {
      stackTraceStart = i;
      break;
    }

    if (line) {
      errorLines.push(line);
    }
  }

  const errorMessage = errorLines.join('\n').trim();

  // Extract stack trace
  const stackTrace = stackTraceStart >= 0
    ? lines.slice(stackTraceStart).join('\n').trim()
    : '';

  // Parse stack trace
  const stackInfo = parseStackTrace(stackTrace);

  // Extract file path
  const filePath = stackInfo?.filePath ||
                  extractFilePath(block) ||
                  extractFilePath(stackTrace) ||
                  'unknown';

  // Extract expected/actual
  const { expected, actual } = extractExpectedActual(errorMessage);

  const failure = {
    testName,
    filePath,
    errorMessage: errorMessage || 'Unknown error',
    stackTrace,
    expected,
    actual,
    lineNumber: stackInfo?.line,
    column: stackInfo?.column,
    failureType: 'unknown'
  };

  // Generate test ID
  if (failure.filePath !== 'unknown' && failure.testName !== 'unknown test') {
    failure.testId = generateTestId(failure.filePath, failure.testName);
  }

  return failure;
}

/**
 * Check if output contains errors
 * @param {string} output - Output to check
 * @returns {boolean} True if contains errors
 */
function containsErrors(output) {
  const errorIndicators = [
    /error/i,
    /fail/i,
    /✕/,
    /✖/,
    /AssertionError/,
    /TypeError/,
    /ReferenceError/
  ];

  return errorIndicators.some(pattern => pattern.test(output));
}

/**
 * Create a generic failure from output
 * @param {string} output - Test output
 * @returns {Object|null} Generic failure object
 */
function createGenericFailure(output) {
  const lines = splitLines(cleanAnsiCodes(output));

  // Find first error-like line
  const errorLine = lines.find(line =>
    /error|fail|✕|✖/i.test(line) && line.trim().length > 0
  );

  if (!errorLine) {
    return null;
  }

  return {
    testName: 'unknown test',
    filePath: 'unknown',
    errorMessage: errorLine.trim(),
    stackTrace: '',
    expected: undefined,
    actual: undefined,
    lineNumber: undefined,
    column: undefined,
    failureType: 'unknown'
  };
}

/**
 * Extract duration from generic output
 * @param {string} output - Output text
 * @returns {number} Duration in milliseconds
 */
function extractGenericDuration(output) {
  // Common duration patterns
  const patterns = [
    /Time:\s+([\d.]+)\s*([a-z]+)?/i,
    /Duration:\s+([\d.]+)\s*([a-z]+)?/i,
    /Finished in\s+([\d.]+)\s*([a-z]+)?/i,
    /Done in\s+([\d.]+)\s*([a-z]+)?/i,
    /(\d+\.?\d*)\s*(ms|s|seconds?)/i
  ];

  for (const pattern of patterns) {
    const match = output.match(pattern);
    if (match) {
      const value = parseFloat(match[1]);
      const unit = match[2] || 's';

      // Convert to milliseconds
      switch (unit.toLowerCase()) {
        case 'ms':
          return value;
        case 's':
        case 'second':
        case 'seconds':
          return value * 1000;
        case 'm':
        case 'min':
        case 'minute':
        case 'minutes':
          return value * 60000;
        default:
          return value * 1000;
      }
    }
  }

  return 0;
}

/**
 * Create empty result object
 * @returns {Object} Empty result
 */
function createEmptyResult() {
  return {
    framework: 'generic',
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
  extractBasicCounts,
  findErrorBlocks,
  parseErrorBlock,
  isValidResult
};
