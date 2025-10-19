/**
 * Report Writer - Write markdown reports to filesystem
 *
 * Handles writing generated markdown reports to the configured
 * report directory with timestamped filenames.
 */

const path = require('path');
const { writeFile, ensureDirectory } = require('../utils/file-utils');
const { formatTimestampForFilename } = require('../utils/timestamp-utils');
const { logger } = require('../utils/logger');

/**
 * Write quality report to file
 * @param {string} reportContent - Markdown report content
 * @param {Object} options - Write options
 * @param {string} options.reportPath - Directory to write report (default: './test-reports')
 * @param {string} options.filename - Custom filename (optional, will generate if not provided)
 * @param {Date} options.timestamp - Custom timestamp for filename (default: now)
 * @returns {Promise<string>} Path to written report file
 */
async function writeReport(reportContent, options = {}) {
  const {
    reportPath = './test-reports',
    filename = null,
    timestamp = new Date()
  } = options;

  try {
    // Ensure report directory exists
    await ensureDirectory(reportPath);
    logger.debug('Report directory ready', { reportPath });

    // Generate filename if not provided
    const reportFilename = filename || generateReportFilename(timestamp);
    const reportFilePath = path.join(reportPath, reportFilename);

    // Write report to file
    await writeFile(reportFilePath, reportContent);

    logger.info('Report written successfully', {
      path: reportFilePath,
      size: reportContent.length
    });

    return reportFilePath;
  } catch (error) {
    logger.error('Failed to write report', { error: error.message });
    throw new Error(`Failed to write report: ${error.message}`);
  }
}

/**
 * Generate timestamped report filename
 * @param {Date} timestamp - Timestamp for filename
 * @returns {string} Report filename
 */
function generateReportFilename(timestamp = new Date()) {
  const formattedTimestamp = formatTimestampForFilename(timestamp);
  return `test-quality-report-${formattedTimestamp}.md`;
}

/**
 * Get report file path without writing
 * @param {Object} options - Options
 * @param {string} options.reportPath - Report directory
 * @param {string} options.filename - Custom filename
 * @param {Date} options.timestamp - Timestamp for filename
 * @returns {string} Full report file path
 */
function getReportFilePath(options = {}) {
  const {
    reportPath = './test-reports',
    filename = null,
    timestamp = new Date()
  } = options;

  const reportFilename = filename || generateReportFilename(timestamp);
  return path.join(reportPath, reportFilename);
}

/**
 * Write multiple reports (e.g., one per test file or category)
 * @param {Object[]} reports - Array of report objects
 * @param {string} reports[].content - Report content
 * @param {string} reports[].name - Report name/category
 * @param {Object} options - Write options
 * @param {string} options.reportPath - Directory to write reports
 * @returns {Promise<string[]>} Array of written file paths
 */
async function writeMultipleReports(reports, options = {}) {
  const { reportPath = './test-reports' } = options;

  try {
    // Ensure report directory exists
    await ensureDirectory(reportPath);

    // Write all reports in parallel
    const writePromises = reports.map(async (report) => {
      const filename = `${report.name}-${formatTimestampForFilename()}.md`;
      const filePath = path.join(reportPath, filename);

      await writeFile(filePath, report.content);
      logger.debug('Report written', { name: report.name, path: filePath });

      return filePath;
    });

    const filePaths = await Promise.all(writePromises);

    logger.info('Multiple reports written successfully', {
      count: filePaths.length,
      reportPath
    });

    return filePaths;
  } catch (error) {
    logger.error('Failed to write multiple reports', { error: error.message });
    throw new Error(`Failed to write multiple reports: ${error.message}`);
  }
}

/**
 * Append content to existing report
 * @param {string} reportPath - Path to existing report
 * @param {string} content - Content to append
 * @returns {Promise<void>}
 */
async function appendToReport(reportPath, content) {
  try {
    const { readFile } = require('../utils/file-utils');

    // Read existing content
    const existingContent = await readFile(reportPath);

    // Append new content
    const updatedContent = existingContent + '\n' + content;

    // Write back
    await writeFile(reportPath, updatedContent);

    logger.info('Content appended to report', { reportPath });
  } catch (error) {
    logger.error('Failed to append to report', { error: error.message });
    throw new Error(`Failed to append to report: ${error.message}`);
  }
}

module.exports = {
  writeReport,
  generateReportFilename,
  getReportFilePath,
  writeMultipleReports,
  appendToReport
};
