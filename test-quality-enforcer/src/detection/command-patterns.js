/**
 * Command Patterns - Centralized regex patterns for test command detection
 *
 * Provides reusable patterns for detecting test framework commands across
 * npm, yarn, pnpm, and direct framework invocations.
 */

/**
 * Test command patterns for different test runners and package managers
 * These patterns detect when test commands are being executed
 */
const TEST_COMMAND_PATTERNS = [
  // npm test variants
  /npm\s+(run\s+)?test/,
  /npm\s+run\s+test:[\w-]+/,

  // yarn test variants
  /yarn\s+test/,
  /yarn\s+run\s+test/,
  /yarn\s+test:[\w-]+/,

  // pnpm test variants
  /pnpm\s+test/,
  /pnpm\s+run\s+test/,
  /pnpm\s+test:[\w-]+/,

  // Direct framework invocations
  /npx\s+jest/,
  /npx\s+vitest/,
  /npx\s+mocha/,
  /node_modules\/\.bin\/jest/,
  /node_modules\/\.bin\/vitest/,
  /node_modules\/\.bin\/mocha/,

  // Node.js native test runner
  /node\s+--test/,
  /node\s+.*--test/,

  // Direct jest/vitest/mocha (when globally installed or in PATH)
  /^jest(\s|$)/,
  /^vitest(\s|$)/,
  /^mocha(\s|$)/
];

/**
 * Test file patterns
 * These patterns detect test files in file paths
 */
const TEST_FILE_PATTERNS = [
  /\.test\.js$/,
  /\.spec\.js$/,
  /\.test\.ts$/,
  /\.spec\.ts$/,
  /\.test\.jsx$/,
  /\.spec\.jsx$/,
  /\.test\.tsx$/,
  /\.spec\.tsx$/,
  /\.test\.mjs$/,
  /\.spec\.mjs$/,
  /\.test\.cjs$/,
  /\.spec\.cjs$/
];

/**
 * Framework detection patterns from command
 * Maps framework names to their command patterns
 */
const FRAMEWORK_COMMAND_PATTERNS = {
  jest: [
    /npx\s+jest/,
    /node_modules\/\.bin\/jest/,
    /^jest(\s|$)/,
    /jest\.config/
  ],
  vitest: [
    /npx\s+vitest/,
    /node_modules\/\.bin\/vitest/,
    /^vitest(\s|$)/,
    /vitest\.config/
  ],
  mocha: [
    /npx\s+mocha/,
    /node_modules\/\.bin\/mocha/,
    /^mocha(\s|$)/,
    /\.mocharc/
  ],
  node: [
    /node\s+--test/
  ]
};

/**
 * Framework detection patterns from output
 * These patterns help identify the framework from test output
 */
const FRAMEWORK_OUTPUT_PATTERNS = {
  jest: [
    /PASS.*\.test\.(js|ts)/,
    /FAIL.*\.test\.(js|ts)/,
    /Test Suites:/,
    /Snapshots:/,
    /expect\(received\)\.toBe\(expected\)/
  ],
  vitest: [
    /✓.*\.test\.(js|ts)/,
    /✖.*\.test\.(js|ts)/,
    /Test Files.*passed/,
    /Duration.*s$/m,
    /FAIL.*>.*>/
  ],
  mocha: [
    /\d+\s+passing/,
    /\d+\s+failing/,
    /AssertionError: expected/,
    /at Context\.<anonymous>/
  ]
};

/**
 * Default exclude patterns for integration and e2e tests
 */
const DEFAULT_EXCLUDE_PATTERNS = [
  '**/*.integration.test.js',
  '**/*.integration.spec.js',
  '**/*.e2e.test.js',
  '**/*.e2e.spec.js',
  '**/e2e/**',
  '**/integration/**'
];

/**
 * Check if a command matches any test command pattern
 * @param {string} command - Command string to check
 * @returns {boolean} True if command is a test command
 */
function isTestCommand(command) {
  if (!command || typeof command !== 'string') {
    return false;
  }

  return TEST_COMMAND_PATTERNS.some(pattern => pattern.test(command));
}

/**
 * Check if a file path is a test file
 * @param {string} filePath - File path to check
 * @returns {boolean} True if file is a test file
 */
function isTestFile(filePath) {
  if (!filePath || typeof filePath !== 'string') {
    return false;
  }

  return TEST_FILE_PATTERNS.some(pattern => pattern.test(filePath));
}

/**
 * Detect framework from command string
 * @param {string} command - Command string
 * @returns {string|null} Framework name or null if not detected
 */
function detectFrameworkFromCommand(command) {
  if (!command || typeof command !== 'string') {
    return null;
  }

  for (const [framework, patterns] of Object.entries(FRAMEWORK_COMMAND_PATTERNS)) {
    if (patterns.some(pattern => pattern.test(command))) {
      return framework;
    }
  }

  return null;
}

/**
 * Detect framework from test output
 * @param {string} output - Test output string
 * @returns {string|null} Framework name or null if not detected
 */
function detectFrameworkFromOutput(output) {
  if (!output || typeof output !== 'string') {
    return null;
  }

  // Count matches for each framework
  const frameworkScores = {};

  for (const [framework, patterns] of Object.entries(FRAMEWORK_OUTPUT_PATTERNS)) {
    frameworkScores[framework] = patterns.filter(pattern => pattern.test(output)).length;
  }

  // Return framework with highest score
  const entries = Object.entries(frameworkScores);
  if (entries.length === 0) {
    return null;
  }

  const sorted = entries.sort((a, b) => b[1] - a[1]);

  // Only return if we have at least one match
  return sorted[0][1] > 0 ? sorted[0][0] : null;
}

/**
 * Get framework-specific command flags
 * @param {string} framework - Framework name
 * @returns {Object} Common flags for the framework
 */
function getFrameworkFlags(framework) {
  const flags = {
    jest: {
      verbose: '--verbose',
      coverage: '--coverage',
      watch: '--watch',
      updateSnapshot: '-u',
      onlyChanged: '-o'
    },
    vitest: {
      verbose: '--reporter=verbose',
      coverage: '--coverage',
      watch: '--watch',
      run: '--run',
      ui: '--ui'
    },
    mocha: {
      verbose: '--reporter=spec',
      coverage: '--require=nyc',
      watch: '--watch',
      grep: '--grep',
      bail: '--bail'
    }
  };

  return flags[framework] || {};
}

module.exports = {
  TEST_COMMAND_PATTERNS,
  TEST_FILE_PATTERNS,
  FRAMEWORK_COMMAND_PATTERNS,
  FRAMEWORK_OUTPUT_PATTERNS,
  DEFAULT_EXCLUDE_PATTERNS,
  isTestCommand,
  isTestFile,
  detectFrameworkFromCommand,
  detectFrameworkFromOutput,
  getFrameworkFlags
};
