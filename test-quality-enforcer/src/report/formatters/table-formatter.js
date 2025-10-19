/**
 * Table Formatter - Generate markdown tables with alignment
 *
 * Provides utilities for creating well-formatted markdown tables
 * with proper column alignment and spacing.
 */

/**
 * Column alignment options
 */
const Alignment = {
  LEFT: 'left',
  CENTER: 'center',
  RIGHT: 'right'
};

/**
 * Format markdown table
 * @param {Object} options - Table options
 * @param {string[]} options.headers - Column headers
 * @param {Array<Array<string|number>>} options.rows - Table rows
 * @param {string[]} options.alignments - Column alignments (left/center/right)
 * @returns {string} Formatted markdown table
 */
function formatTable({ headers, rows, alignments = [] }) {
  if (!Array.isArray(headers) || headers.length === 0) {
    throw new Error('Table must have at least one header');
  }

  if (!Array.isArray(rows)) {
    throw new Error('Rows must be an array');
  }

  const numColumns = headers.length;

  // Default to left alignment if not specified
  const columnAlignments = alignments.length === numColumns
    ? alignments
    : Array(numColumns).fill(Alignment.LEFT);

  // Calculate column widths
  const columnWidths = calculateColumnWidths(headers, rows);

  // Build table
  let table = '';

  // Header row
  table += '| ';
  table += headers.map((header, i) => padCell(header, columnWidths[i])).join(' | ');
  table += ' |\n';

  // Separator row
  table += '|';
  columnAlignments.forEach((alignment, i) => {
    const separator = createSeparator(columnWidths[i], alignment);
    table += separator + '|';
  });
  table += '\n';

  // Data rows
  rows.forEach(row => {
    if (row.length !== numColumns) {
      throw new Error(`Row has ${row.length} columns but expected ${numColumns}`);
    }

    table += '| ';
    table += row.map((cell, i) => {
      const cellStr = cell === null || cell === undefined ? '' : String(cell);
      return padCell(cellStr, columnWidths[i]);
    }).join(' | ');
    table += ' |\n';
  });

  return table;
}

/**
 * Calculate optimal width for each column
 * @param {string[]} headers - Column headers
 * @param {Array<Array>} rows - Table rows
 * @returns {number[]} Column widths
 * @private
 */
function calculateColumnWidths(headers, rows) {
  const widths = headers.map(h => h.length);

  rows.forEach(row => {
    row.forEach((cell, i) => {
      const cellStr = cell === null || cell === undefined ? '' : String(cell);
      widths[i] = Math.max(widths[i], cellStr.length);
    });
  });

  return widths;
}

/**
 * Pad cell content to match column width
 * @param {string} content - Cell content
 * @param {number} width - Column width
 * @returns {string} Padded content
 * @private
 */
function padCell(content, width) {
  const padding = width - content.length;
  if (padding <= 0) {
    return content;
  }

  return content + ' '.repeat(padding);
}

/**
 * Create separator line for table header
 * @param {number} width - Column width
 * @param {string} alignment - Column alignment
 * @returns {string} Separator
 * @private
 */
function createSeparator(width, alignment) {
  const dashes = '-'.repeat(width);

  if (alignment === Alignment.CENTER) {
    return `:${dashes}:`;
  } else if (alignment === Alignment.RIGHT) {
    return `${dashes}:`;
  } else {
    return `${dashes}`;
  }
}

/**
 * Format simple two-column table (key-value pairs)
 * @param {Object} data - Object with key-value pairs
 * @param {string} keyHeader - Header for keys column (default: 'Key')
 * @param {string} valueHeader - Header for values column (default: 'Value')
 * @returns {string} Formatted table
 */
function formatKeyValueTable(data, keyHeader = 'Key', valueHeader = 'Value') {
  const rows = Object.entries(data).map(([key, value]) => [
    key,
    value === null || value === undefined ? '' : String(value)
  ]);

  return formatTable({
    headers: [keyHeader, valueHeader],
    rows,
    alignments: [Alignment.LEFT, Alignment.LEFT]
  });
}

/**
 * Format metrics table with percentages and status
 * @param {Object[]} metrics - Array of metric objects
 * @param {string} metrics[].name - Metric name
 * @param {number} metrics[].value - Metric value (percentage)
 * @param {string} metrics[].status - Status symbol (✓ or ✗)
 * @returns {string} Formatted metrics table
 */
function formatMetricsTable(metrics) {
  if (!Array.isArray(metrics) || metrics.length === 0) {
    throw new Error('Metrics must be a non-empty array');
  }

  const rows = metrics.map(metric => [
    metric.name,
    `${metric.value.toFixed(0)}%`,
    metric.status || ''
  ]);

  return formatTable({
    headers: ['Metric', 'Percentage', 'Status'],
    rows,
    alignments: [Alignment.LEFT, Alignment.RIGHT, Alignment.CENTER]
  });
}

/**
 * Format coverage table
 * @param {Object} coverage - Coverage metrics
 * @param {number} coverage.lines - Lines coverage percentage
 * @param {number} coverage.branches - Branches coverage percentage
 * @param {number} coverage.functions - Functions coverage percentage
 * @param {number} coverage.statements - Statements coverage percentage
 * @param {Object} thresholds - Coverage thresholds
 * @returns {string} Formatted coverage table
 */
function formatCoverageTable(coverage, thresholds = {}) {
  const defaultThresholds = {
    lines: 80,
    branches: 80,
    functions: 80,
    statements: 80
  };

  const mergedThresholds = { ...defaultThresholds, ...thresholds };

  const metrics = [
    {
      name: 'Lines',
      value: coverage.lines || 0,
      status: (coverage.lines || 0) >= mergedThresholds.lines ? '✓' : '✗'
    },
    {
      name: 'Branches',
      value: coverage.branches || 0,
      status: (coverage.branches || 0) >= mergedThresholds.branches ? '✓' : '✗'
    },
    {
      name: 'Functions',
      value: coverage.functions || 0,
      status: (coverage.functions || 0) >= mergedThresholds.functions ? '✓' : '✗'
    },
    {
      name: 'Statements',
      value: coverage.statements || 0,
      status: (coverage.statements || 0) >= mergedThresholds.statements ? '✓' : '✗'
    }
  ];

  return formatMetricsTable(metrics);
}

/**
 * Format performance table
 * @param {Object} performance - Performance metrics
 * @param {number} performance.totalTime - Total suite time in ms
 * @param {number} performance.avgTestTime - Average test time in ms
 * @param {number} performance.slowestTest - Slowest test time in ms
 * @param {number} performance.testCount - Number of tests
 * @returns {string} Formatted performance table
 */
function formatPerformanceTable(performance) {
  const rows = [
    ['Total suite time', `${(performance.totalTime / 1000).toFixed(1)}s`],
    ['Average test time', `${performance.avgTestTime.toFixed(0)}ms`],
    ['Slowest test', `${performance.slowestTest.toFixed(0)}ms`],
    ['Number of tests', performance.testCount.toString()]
  ];

  return formatTable({
    headers: ['Metric', 'Value'],
    rows,
    alignments: [Alignment.LEFT, Alignment.RIGHT]
  });
}

module.exports = {
  formatTable,
  formatKeyValueTable,
  formatMetricsTable,
  formatCoverageTable,
  formatPerformanceTable,
  Alignment
};
