/**
 * Parser Utilities - Common parsing utilities for test output parsers
 *
 * Provides shared functionality for extracting information from test outputs,
 * including stack traces, expected/actual values, and test counts.
 */

/**
 * Parse stack trace to extract file path and line number
 * @param {string} stackTrace - Stack trace string
 * @returns {Object|null} Parsed stack trace info or null
 */
function parseStackTrace(stackTrace) {
  if (!stackTrace || typeof stackTrace !== 'string') {
    return null;
  }

  // Common stack trace patterns across frameworks
  const patterns = [
    // Vitest style: ❯ src/file.js:13:23 (check first as it's most specific)
    /❯\s+(.+?):(\d+):(\d+)/,
    // Jest/Node style: at Object.<anonymous> (path/to/file.js:13:20)
    /at\s+.*?\((.+?):(\d+):(\d+)\)/,
    // Mocha style: at Context.<anonymous> (test/file.js:13:27)
    /at\s+.*?\s+\((.+?):(\d+):(\d+)\)/,
    // Simple format: path/to/file.js:13:20
    /^\s*(.+?):(\d+):(\d+)/m
  ];

  for (const pattern of patterns) {
    const match = stackTrace.match(pattern);
    if (match) {
      return {
        filePath: match[1].trim(),
        line: parseInt(match[2], 10),
        column: parseInt(match[3], 10)
      };
    }
  }

  return null;
}

/**
 * Extract expected and actual values from error message
 * @param {string} errorMessage - Error message containing expected/actual
 * @returns {Object} Object with expected and actual properties
 */
function extractExpectedActual(errorMessage) {
  if (!errorMessage || typeof errorMessage !== 'string') {
    return { expected: undefined, actual: undefined };
  }

  const result = { expected: undefined, actual: undefined };

  // Jest format: Expected: "value" / Received: "value"
  const jestExpectedMatch = errorMessage.match(/Expected:\s*(.+?)$/m);
  const jestReceivedMatch = errorMessage.match(/Received:\s*(.+?)$/m);

  if (jestExpectedMatch && jestReceivedMatch) {
    result.expected = parseValue(jestExpectedMatch[1].trim());
    result.actual = parseValue(jestReceivedMatch[1].trim());
    return result;
  }

  // Vitest format: expected X to deeply equal Y
  const vitestMatch = errorMessage.match(/expected\s+(.+?)\s+to\s+(?:deeply\s+)?equal\s+(.+?)$/m);
  if (vitestMatch) {
    result.actual = parseValue(vitestMatch[1].trim());
    result.expected = parseValue(vitestMatch[2].trim());
    return result;
  }

  // Mocha format: expected X to equal Y (+ expected - actual)
  const mochaMatch = errorMessage.match(/expected\s+(.+?)\s+to\s+equal\s+(.+?)$/m);
  if (mochaMatch) {
    result.actual = parseValue(mochaMatch[1].trim());
    result.expected = parseValue(mochaMatch[2].trim());
    return result;
  }

  // Look for + expected - actual format
  const diffMatch = errorMessage.match(/\+\s*(.+?)$/m);
  const actualMatch = errorMessage.match(/-\s*(.+?)$/m);

  if (diffMatch) {
    result.expected = parseValue(diffMatch[1].trim());
  }
  if (actualMatch) {
    result.actual = parseValue(actualMatch[1].trim());
  }

  return result;
}

/**
 * Parse a value string into appropriate type
 * @param {string} valueStr - Value string to parse
 * @returns {*} Parsed value
 */
function parseValue(valueStr) {
  if (!valueStr || typeof valueStr !== 'string') {
    return valueStr;
  }

  const trimmed = valueStr.trim();

  // null
  if (trimmed === 'null') {
    return null;
  }

  // undefined
  if (trimmed === 'undefined') {
    return undefined;
  }

  // boolean
  if (trimmed === 'true') {
    return true;
  }
  if (trimmed === 'false') {
    return false;
  }

  // number
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return parseFloat(trimmed);
  }

  // string (remove quotes if present)
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }

  // Return as-is if can't parse
  return trimmed;
}

/**
 * Extract test counts from output
 * @param {string} output - Test output
 * @param {Object} patterns - Regex patterns for counts
 * @returns {Object} Test counts
 */
function extractTestCounts(output, patterns) {
  const result = {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0
  };

  if (!output || typeof output !== 'string') {
    return result;
  }

  if (patterns.passed) {
    const passedMatch = output.match(patterns.passed);
    if (passedMatch) {
      result.passed = parseInt(passedMatch[1], 10) || 0;
    }
  }

  if (patterns.failed) {
    const failedMatch = output.match(patterns.failed);
    if (failedMatch) {
      result.failed = parseInt(failedMatch[1], 10) || 0;
    }
  }

  if (patterns.skipped) {
    const skippedMatch = output.match(patterns.skipped);
    if (skippedMatch) {
      result.skipped = parseInt(skippedMatch[1], 10) || 0;
    }
  }

  if (patterns.total) {
    const totalMatch = output.match(patterns.total);
    if (totalMatch) {
      result.total = parseInt(totalMatch[1], 10) || 0;
    }
  } else {
    // Calculate total if not provided
    result.total = result.passed + result.failed + result.skipped;
  }

  return result;
}

/**
 * Extract duration from output
 * @param {string} output - Test output
 * @param {RegExp} pattern - Regex pattern for duration
 * @returns {number} Duration in milliseconds
 */
function extractDuration(output, pattern) {
  if (!output || typeof output !== 'string' || !pattern) {
    return 0;
  }

  const match = output.match(pattern);
  if (!match) {
    return 0;
  }

  const value = parseFloat(match[1]);
  if (isNaN(value)) {
    return 0;
  }

  // Check for unit in capture group 2 or after the value
  const unit = match[2] || match[0].match(/\d+(\.\d+)?\s*([a-z]+)/i)?.[2] || 's';

  // Convert to milliseconds
  switch (unit.toLowerCase()) {
    case 'ms':
      return value;
    case 's':
      return value * 1000;
    case 'm':
    case 'min':
      return value * 60000;
    default:
      return value * 1000; // Default to seconds
  }
}

/**
 * Clean ANSI color codes from output
 * @param {string} output - Output with ANSI codes
 * @returns {string} Clean output
 */
function cleanAnsiCodes(output) {
  if (!output || typeof output !== 'string') {
    return '';
  }

  // Remove ANSI escape codes
  return output.replace(/\x1b\[[0-9;]*m/g, '');
}

/**
 * Split output into lines, handling different line endings
 * @param {string} output - Output to split
 * @returns {string[]} Array of lines
 */
function splitLines(output) {
  if (!output && output !== '') {
    return [];
  }

  if (typeof output !== 'string') {
    return [];
  }

  return output.split(/\r?\n/);
}

/**
 * Extract file path from test identifier or error
 * @param {string} text - Text containing file path
 * @returns {string|null} Extracted file path or null
 */
function extractFilePath(text) {
  if (!text || typeof text !== 'string') {
    return null;
  }

  // Common patterns for file paths in test output
  const patterns = [
    // PASS/FAIL markers
    /(?:PASS|FAIL)\s+(.+\.(?:test|spec)\.[jt]sx?)/,
    // At statements
    /at\s+.*?\((.+\.(?:test|spec)\.[jt]sx?):\d+:\d+\)/,
    // Simple file path
    /([^\s]+\.(?:test|spec)\.[jt]sx?)/
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * Normalize test name by removing extra whitespace
 * @param {string} testName - Test name to normalize
 * @returns {string} Normalized test name
 */
function normalizeTestName(testName) {
  if (!testName || typeof testName !== 'string') {
    return '';
  }

  return testName
    .replace(/\s+/g, ' ')
    .replace(/›/g, '>')
    .trim();
}

/**
 * Check if output indicates all tests passed
 * @param {string} output - Test output
 * @returns {boolean} True if all tests passed
 */
function allTestsPassed(output) {
  if (!output || typeof output !== 'string') {
    return false;
  }

  const indicators = [
    // Jest
    /Tests:\s+\d+\s+passed,\s+\d+\s+total/,
    /Test Suites:.*passed/,
    // Vitest
    /Test Files\s+\d+\s+passed/,
    /Tests\s+\d+\s+passed/,
    // Mocha
    /\d+\s+passing/
  ];

  const hasPassIndicator = indicators.some(pattern => pattern.test(output));

  // Check for failure indicators
  const failureIndicators = [
    /FAIL/,
    /✕/,
    /✖/,
    /failing/,
    /failed/
  ];

  const hasFailIndicator = failureIndicators.some(pattern => pattern.test(output));

  return hasPassIndicator && !hasFailIndicator;
}

module.exports = {
  parseStackTrace,
  extractExpectedActual,
  parseValue,
  extractTestCounts,
  extractDuration,
  cleanAnsiCodes,
  splitLines,
  extractFilePath,
  normalizeTestName,
  allTestsPassed
};
