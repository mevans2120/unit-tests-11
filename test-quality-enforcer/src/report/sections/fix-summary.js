/**
 * Fix Summary Section Builder
 *
 * Generates the fix summary section listing all tests that were
 * successfully fixed during the fix cycle.
 */

const {
  formatHeader,
  formatListItem,
  formatKeyValue,
  formatCheckmark
} = require('../formatters/markdown-formatter');

/**
 * Build fix summary section
 * @param {Object} fixSummary - Fix summary data from fix orchestrator
 * @param {Array} fixSummary.fixedTests - Array of fixed test objects
 * @param {number} fixSummary.totalAttempts - Total fix attempts made
 * @returns {string} Formatted fix summary section
 */
function buildFixSummary(fixSummary = {}) {
  const fixedTests = fixSummary.fixedTests || [];
  const totalAttempts = fixSummary.totalAttempts || 0;

  let section = formatHeader('Fix Summary', 2);
  section += '\n';

  if (fixedTests.length === 0) {
    section += 'No tests required fixing - all tests passed on first run.\n\n';
    return section;
  }

  // Add subsection header
  section += formatHeader('Tests Fixed', 3);
  section += '\n';

  // List each fixed test
  fixedTests.forEach(test => {
    const testLine = formatFixedTest(test);
    section += testLine;
  });

  section += '\n';

  // Add summary statistics
  section += formatKeyValue(
    'Total Fixed',
    `${fixedTests.length} test${fixedTests.length === 1 ? '' : 's'} in ${totalAttempts} attempt${totalAttempts === 1 ? '' : 's'}`
  );

  section += '\n';

  return section;
}

/**
 * Format a single fixed test entry
 * @param {Object} test - Fixed test object
 * @param {string} test.testId - Test identifier (file::testName)
 * @param {string} test.fixDescription - Description of the fix applied
 * @param {number} test.attempts - Number of attempts to fix
 * @param {string} test.strategy - Fix strategy used
 * @returns {string} Formatted test entry
 * @private
 */
function formatFixedTest(test) {
  const { testId, fixDescription, attempts } = test;

  // Format: ✓ `testId` - fixDescription
  let line = `${formatCheckmark()} ${formatInlineCode(testId)}`;

  if (fixDescription) {
    line += ` - ${fixDescription}`;
  }

  // Optionally add attempt count if more than 1
  if (attempts && attempts > 1) {
    line += ` (${attempts} attempt${attempts === 1 ? '' : 's'})`;
  }

  return formatListItem(line, 0);
}

/**
 * Format inline code (helper to avoid circular dependency)
 * @param {string} text - Code text
 * @returns {string} Formatted inline code
 * @private
 */
function formatInlineCode(text) {
  return `\`${text}\``;
}

/**
 * Extract test display name from test ID
 * @param {string} testId - Test identifier (file::testName)
 * @returns {Object} Parsed test info
 * @private
 */
function parseTestId(testId) {
  const parts = testId.split('::');
  if (parts.length === 2) {
    return {
      file: parts[0],
      name: parts[1]
    };
  }

  return {
    file: testId,
    name: testId
  };
}

/**
 * Group fixed tests by file
 * @param {Array} fixedTests - Array of fixed test objects
 * @returns {Object} Tests grouped by file
 */
function groupTestsByFile(fixedTests) {
  const grouped = {};

  fixedTests.forEach(test => {
    const { file } = parseTestId(test.testId);

    if (!grouped[file]) {
      grouped[file] = [];
    }

    grouped[file].push(test);
  });

  return grouped;
}

/**
 * Build fix summary with tests grouped by file
 * @param {Object} fixSummary - Fix summary data
 * @returns {string} Formatted fix summary with grouping
 */
function buildGroupedFixSummary(fixSummary = {}) {
  const fixedTests = fixSummary.fixedTests || [];
  const totalAttempts = fixSummary.totalAttempts || 0;

  let section = formatHeader('Fix Summary', 2);
  section += '\n';

  if (fixedTests.length === 0) {
    section += 'No tests required fixing - all tests passed on first run.\n\n';
    return section;
  }

  // Group by file
  const grouped = groupTestsByFile(fixedTests);

  // List tests grouped by file
  section += formatHeader('Tests Fixed', 3);
  section += '\n';

  Object.entries(grouped).forEach(([file, tests]) => {
    section += formatKeyValue('File', formatInlineCode(file));
    tests.forEach(test => {
      const { name } = parseTestId(test.testId);
      const testLine = formatListItem(
        `${formatCheckmark()} ${name}${test.fixDescription ? ` - ${test.fixDescription}` : ''}`,
        1
      );
      section += testLine;
    });
    section += '\n';
  });

  // Add summary statistics
  section += formatKeyValue(
    'Total Fixed',
    `${fixedTests.length} test${fixedTests.length === 1 ? '' : 's'} in ${totalAttempts} attempt${totalAttempts === 1 ? '' : 's'}`
  );

  section += '\n';

  return section;
}

module.exports = {
  buildFixSummary,
  buildGroupedFixSummary
};
