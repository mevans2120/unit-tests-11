/**
 * Jest Parser - Parse Jest test output
 *
 * Extracts test results, failures, and metadata from Jest CLI output.
 */

const {
  parseStackTrace,
  extractExpectedActual,
  extractTestCounts,
  extractDuration,
  cleanAnsiCodes,
  splitLines,
  extractFilePath,
  normalizeTestName
} = require('./parser-utils');
const { generateTestId } = require('../utils/test-identifier');
const { logger } = require('../utils/logger');

/**
 * Parse Jest test output
 * @param {string} output - Raw Jest output
 * @returns {Object} Parsed test results
 */
function parse(output) {
  if (!output || typeof output !== 'string') {
    logger.warn('Invalid output provided to Jest parser');
    return createEmptyResult();
  }

  // Clean ANSI codes
  const cleanOutput = cleanAnsiCodes(output);
  const lines = splitLines(cleanOutput);

  // Extract test counts
  const counts = extractTestCounts(cleanOutput, {
    passed: /Tests:.*?(\d+)\s+passed/,
    failed: /Tests:.*?(\d+)\s+failed/,
    skipped: /Tests:.*?(\d+)\s+skipped/,
    total: /Tests:.*?(\d+)\s+total/
  });

  // Extract duration
  const duration = extractDuration(cleanOutput, /Time:\s+([\d.]+)\s*([a-z]+)?/i);

  // Extract failures
  const failures = extractFailures(cleanOutput, lines);

  const result = {
    framework: 'jest',
    totalTests: counts.total,
    passedTests: counts.passed,
    failedTests: counts.failed,
    skippedTests: counts.skipped,
    failures,
    duration,
    rawOutput: output
  };

  logger.debug('Jest output parsed', {
    totalTests: result.totalTests,
    passedTests: result.passedTests,
    failedTests: result.failedTests,
    failureCount: failures.length
  });

  return result;
}

/**
 * Extract failure details from Jest output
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
  // Jest failures start with ● (bullet point)
  const blocks = [];
  const lines = splitLines(output);

  let currentBlock = [];
  let inFailureBlock = false;
  let sawAtStatement = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if line starts a failure block
    if (line.trim().startsWith('●')) {
      // Save previous block if exists
      if (currentBlock.length > 0) {
        blocks.push(currentBlock.join('\n'));
      }
      currentBlock = [line];
      inFailureBlock = true;
      sawAtStatement = false;
    } else if (inFailureBlock) {
      currentBlock.push(line);

      // Track if we've seen an "at" statement (part of stack trace)
      if (line.trim().startsWith('at ')) {
        sawAtStatement = true;
      }

      // End block after we've seen at statement and hit empty line before summary
      if (sawAtStatement && line.trim() === '') {
        const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : '';

        // Check if next line is summary or new section
        if (nextLine.startsWith('Test Suites:') ||
            nextLine.startsWith('PASS') ||
            nextLine.startsWith('FAIL') ||
            nextLine.startsWith('●')) {
          blocks.push(currentBlock.join('\n'));
          currentBlock = [];
          inFailureBlock = false;
          sawAtStatement = false;
        }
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
 * Parse a single failure block
 * @param {string} block - Failure block text
 * @returns {Object|null} Failure object or null
 */
function parseFailureBlock(block) {
  if (!block || typeof block !== 'string') {
    return null;
  }

  const lines = splitLines(block);

  // First line should contain test name after ●
  const testNameLine = lines[0];
  const testNameMatch = testNameLine.match(/●\s+(.+)/);
  if (!testNameMatch) {
    logger.debug('Could not extract test name from failure block');
    return null;
  }

  const testName = normalizeTestName(testNameMatch[1]);

  // Extract error message (lines between test name and stack trace)
  const errorLines = [];
  let stackTraceStart = -1;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();

    // Stack trace starts with line numbers showing source code
    if (line.match(/^\d+\s*\|/) || line.match(/>\s*\d+\s*\|/)) {
      stackTraceStart = i;
      break;
    }

    if (line) {
      errorLines.push(line);
    }
  }

  const errorMessage = errorLines.join('\n').trim();

  // Extract stack trace - include everything from code snippet onwards
  let stackTraceEnd = lines.length;

  // Find where stack trace ends (empty line followed by Test Suites summary)
  for (let i = stackTraceStart >= 0 ? stackTraceStart : 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === '' && i + 1 < lines.length) {
      const nextLine = lines[i + 1].trim();
      if (nextLine.startsWith('Test Suites:') || nextLine.startsWith('PASS') || nextLine.startsWith('FAIL')) {
        stackTraceEnd = i;
        break;
      }
    }
  }

  const stackTraceLines = stackTraceStart >= 0 ? lines.slice(stackTraceStart, stackTraceEnd) : [];
  const stackTrace = stackTraceLines.join('\n').trim();

  // Parse stack trace to get file and line
  const stackInfo = parseStackTrace(stackTrace);

  // Extract expected/actual values
  const { expected, actual } = extractExpectedActual(errorMessage);

  // Determine failure type
  const failureType = determineFailureType(errorMessage);

  const failure = {
    testName,
    filePath: stackInfo?.filePath || extractFilePathFromBlock(block),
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
 * Extract file path from failure block
 * @param {string} block - Failure block
 * @returns {string|null} File path or null
 */
function extractFilePathFromBlock(block) {
  // Look for file path in stack trace
  const fileMatch = block.match(/at\s+.*?\((.+\.(?:test|spec)\.[jt]sx?):\d+:\d+\)/);
  if (fileMatch) {
    return fileMatch[1];
  }

  // Look in code snippet markers
  const snippetMatch = block.match(/>\s*\d+\s*\|\s*.*$/m);
  if (snippetMatch) {
    // Try to find file reference before snippet
    const beforeSnippet = block.substring(0, block.indexOf(snippetMatch[0]));
    const pathMatch = beforeSnippet.match(/([^\s]+\.(?:test|spec)\.[jt]sx?)/);
    if (pathMatch) {
      return pathMatch[1];
    }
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

  if (errorMessage.includes('expect(received).toBe(expected)') ||
      errorMessage.includes('expect(received).toEqual(expected)')) {
    return 'assertion';
  }

  if (errorMessage.includes('toMatchSnapshot')) {
    return 'snapshot';
  }

  if (errorMessage.includes('timeout') || errorMessage.includes('Exceeded timeout')) {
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
    framework: 'jest',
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
  if (!result || typeof result !== 'object') {
    return false;
  }

  return typeof result.totalTests === 'number' &&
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
