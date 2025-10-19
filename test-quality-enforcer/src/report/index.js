/**
 * Report Module - Entry point for report generation functionality
 *
 * Exports all report generation components including formatters,
 * section builders, and the main report generator.
 */

// Main report generator
const {
  generateReport,
  generateAndWriteReport,
  generateSummaryReport,
  generateDimensionReport
} = require('./report-generator');

// Report writer
const {
  writeReport,
  generateReportFilename,
  getReportFilePath,
  writeMultipleReports,
  appendToReport
} = require('./report-writer');

// Formatters
const markdownFormatter = require('./formatters/markdown-formatter');
const tableFormatter = require('./formatters/table-formatter');

// Section builders
const { buildExecutiveSummary } = require('./sections/executive-summary');
const { buildFixSummary, buildGroupedFixSummary } = require('./sections/fix-summary');
const {
  buildRemovalRecommendations,
  buildRemovalRecommendationsWithSummary
} = require('./sections/removal-recommendations');
const { buildQualityAnalysis } = require('./sections/quality-analysis');
const { buildActionItems, buildCustomActionItems } = require('./sections/action-items');
const { buildConclusion } = require('./sections/conclusion');

module.exports = {
  // Main report generator
  generateReport,
  generateAndWriteReport,
  generateSummaryReport,
  generateDimensionReport,

  // Report writer
  writeReport,
  generateReportFilename,
  getReportFilePath,
  writeMultipleReports,
  appendToReport,

  // Formatters (as namespaces)
  formatters: {
    markdown: markdownFormatter,
    table: tableFormatter
  },

  // Section builders
  sections: {
    buildExecutiveSummary,
    buildFixSummary,
    buildGroupedFixSummary,
    buildRemovalRecommendations,
    buildRemovalRecommendationsWithSummary,
    buildQualityAnalysis,
    buildActionItems,
    buildCustomActionItems,
    buildConclusion
  }
};
