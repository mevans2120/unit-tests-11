/**
 * Test Detector - Detects when test commands are executed
 *
 * Identifies test command executions from tool output and determines
 * if they should be processed by the plugin.
 */

const {
  isTestCommand,
  isTestFile,
  detectFrameworkFromCommand
} = require('./command-patterns');
const { logger } = require('../utils/logger');

/**
 * Detect if a command is a test execution
 * @param {string} command - Command string to analyze
 * @returns {Object|null} Detection result or null if not a test command
 */
function detectTestCommand(command) {
  if (!command || typeof command !== 'string') {
    logger.debug('Invalid command provided to detectTestCommand', { command });
    return null;
  }

  const trimmedCommand = command.trim();

  if (!isTestCommand(trimmedCommand)) {
    logger.debug('Command is not a test command', { command: trimmedCommand });
    return null;
  }

  const framework = detectFrameworkFromCommand(trimmedCommand);

  logger.debug('Test command detected', {
    command: trimmedCommand,
    framework: framework || 'unknown'
  });

  return {
    isTest: true,
    command: trimmedCommand,
    framework: framework || 'unknown',
    timestamp: new Date().toISOString()
  };
}

/**
 * Check if a test command should be excluded based on exclude patterns
 * @param {string} command - Command string
 * @param {string[]} excludePatterns - Array of glob patterns to exclude
 * @returns {boolean} True if command should be excluded
 */
function shouldExcludeCommand(command, excludePatterns = []) {
  if (!command || typeof command !== 'string') {
    return false;
  }

  if (!Array.isArray(excludePatterns) || excludePatterns.length === 0) {
    return false;
  }

  // Check if command contains any exclude pattern keywords
  const hasExcludedKeyword = excludePatterns.some(pattern => {
    // Convert glob pattern to simple string match
    // e.g., "**/*.e2e.test.js" -> "e2e"
    // Filter out common keywords that would match too broadly
    const commonKeywords = ['test', 'spec', 'js', 'ts', 'jsx', 'tsx', 'mjs', 'cjs'];

    const keywords = pattern
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/\//g, '')
      .match(/[\w-]+/g) || [];

    const specificKeywords = keywords.filter(k => !commonKeywords.includes(k.toLowerCase()));

    return specificKeywords.some(keyword => command.includes(keyword));
  });

  if (hasExcludedKeyword) {
    logger.debug('Command excluded by pattern', {
      command,
      excludePatterns
    });
  }

  return hasExcludedKeyword;
}

/**
 * Check if a file path should be excluded
 * @param {string} filePath - File path to check
 * @param {string[]} excludePatterns - Array of glob patterns to exclude
 * @returns {boolean} True if file should be excluded
 */
function shouldExcludeFile(filePath, excludePatterns = []) {
  if (!filePath || typeof filePath !== 'string') {
    return false;
  }

  if (!Array.isArray(excludePatterns) || excludePatterns.length === 0) {
    return false;
  }

  // Simple pattern matching for common cases
  const isExcluded = excludePatterns.some(pattern => {
    // Convert glob pattern to regex
    const regexPattern = pattern
      .replace(/\./g, '\\.')
      .replace(/\*\*/g, '.*')
      .replace(/\*/g, '[^/]*');

    const regex = new RegExp(regexPattern);
    return regex.test(filePath);
  });

  if (isExcluded) {
    logger.debug('File excluded by pattern', {
      filePath,
      excludePatterns
    });
  }

  return isExcluded;
}

/**
 * Extract test file paths from command arguments
 * @param {string} command - Command string
 * @returns {string[]} Array of test file paths found in command
 */
function extractTestFilesFromCommand(command) {
  if (!command || typeof command !== 'string') {
    return [];
  }

  // Split command into parts
  const parts = command.split(/\s+/);

  // Find parts that look like test files
  const testFiles = parts.filter(part => {
    // Skip flags and options
    if (part.startsWith('-')) {
      return false;
    }

    return isTestFile(part);
  });

  logger.debug('Extracted test files from command', {
    command,
    testFiles
  });

  return testFiles;
}

/**
 * Analyze a tool execution to determine if it's a test run
 * @param {string} toolName - Name of the tool that was executed
 * @param {Object} toolInput - Input provided to the tool
 * @param {string} toolOutput - Output from the tool execution
 * @param {Object} options - Analysis options
 * @param {string[]} options.excludePatterns - Patterns to exclude
 * @returns {Object|null} Analysis result or null if not a test execution
 */
function analyzeToolExecution(toolName, toolInput, toolOutput, options = {}) {
  const { excludePatterns = [] } = options;

  // Check if tool is bash/shell
  if (toolName !== 'bash' && toolName !== 'sh' && toolName !== 'shell') {
    logger.debug('Tool is not a shell command executor', { toolName });
    return null;
  }

  // Extract command from tool input
  let command = '';
  if (typeof toolInput === 'string') {
    command = toolInput;
  } else if (toolInput && typeof toolInput === 'object' && toolInput.command) {
    command = toolInput.command;
  } else {
    logger.debug('Could not extract command from tool input', { toolInput });
    return null;
  }

  // Detect if it's a test command
  const detection = detectTestCommand(command);
  if (!detection) {
    return null;
  }

  // Check if should be excluded
  if (shouldExcludeCommand(command, excludePatterns)) {
    logger.info('Test command excluded by configuration', { command });
    return null;
  }

  // Extract test files if present
  const testFiles = extractTestFilesFromCommand(command);

  return {
    ...detection,
    toolName,
    toolInput,
    output: toolOutput,
    testFiles,
    shouldProcess: true
  };
}

/**
 * Get test file patterns for glob matching
 * @returns {string[]} Array of glob patterns for test files
 */
function getTestFilePatterns() {
  return [
    '**/*.test.js',
    '**/*.spec.js',
    '**/*.test.ts',
    '**/*.spec.ts',
    '**/*.test.jsx',
    '**/*.spec.jsx',
    '**/*.test.tsx',
    '**/*.spec.tsx',
    '**/*.test.mjs',
    '**/*.spec.mjs',
    '**/*.test.cjs',
    '**/*.spec.cjs'
  ];
}

module.exports = {
  detectTestCommand,
  shouldExcludeCommand,
  shouldExcludeFile,
  extractTestFilesFromCommand,
  analyzeToolExecution,
  getTestFilePatterns
};
