/**
 * Report Generator - Orchestrate complete report generation
 *
 * Assembles all report sections into a complete markdown document
 * and coordinates report writing to filesystem.
 */

const {
  formatHeader,
  formatKeyValue,
  formatHorizontalRule
} = require('./formatters/markdown-formatter');
const { formatTimestampForDisplay: formatDisplayTime } = require('../utils/timestamp-utils');
const { buildExecutiveSummary } = require('./sections/executive-summary');
const { buildFixSummary } = require('./sections/fix-summary');
const { buildRemovalRecommendations } = require('./sections/removal-recommendations');
const { buildQualityAnalysis } = require('./sections/quality-analysis');
const { buildActionItems } = require('./sections/action-items');
const { buildConclusion } = require('./sections/conclusion');
const { writeReport } = require('./report-writer');
const { logger } = require('../utils/logger');

/**
 * Generate complete quality report
 * @param {Object} qualityReport - Quality evaluation from orchestrator
 * @param {Object} fixSummary - Fix summary from fix orchestrator
 * @param {Object} options - Generation options
 * @param {string} options.projectName - Project name for header
 * @param {number} options.totalTests - Total number of tests
 * @param {number} options.passRate - Pass rate percentage (default: 100)
 * @returns {Promise<Object>} Generated report info
 */
async function generateReport(qualityReport, fixSummary = {}, options = {}) {
  try {
    logger.info('Generating quality report');

    const {
      projectName = 'Test Suite',
      totalTests = 0,
      passRate = 100
    } = options;

    // Build report header
    let report = buildReportHeader(projectName, totalTests, passRate);

    // Add horizontal rule
    report += formatHorizontalRule();
    report += '\n';

    // Build each section
    report += buildExecutiveSummary(qualityReport, fixSummary);
    report += formatHorizontalRule();
    report += '\n';

    report += buildFixSummary(fixSummary);
    report += formatHorizontalRule();
    report += '\n';

    report += buildRemovalRecommendations(fixSummary);
    report += formatHorizontalRule();
    report += '\n';

    report += buildQualityAnalysis(qualityReport);
    report += formatHorizontalRule();
    report += '\n';

    report += buildActionItems(qualityReport);
    report += formatHorizontalRule();
    report += '\n';

    report += buildConclusion(qualityReport, fixSummary);

    logger.info('Report generated successfully', {
      length: report.length,
      sections: 7
    });

    return {
      content: report,
      metadata: {
        projectName,
        totalTests,
        passRate,
        overallGrade: qualityReport.overallGrade,
        timestamp: new Date().toISOString()
      }
    };
  } catch (error) {
    logger.error('Failed to generate report', { error: error.message });
    throw new Error(`Failed to generate report: ${error.message}`);
  }
}

/**
 * Generate and write report to file
 * @param {Object} qualityReport - Quality evaluation
 * @param {Object} fixSummary - Fix summary
 * @param {Object} options - Options (includes generation and write options)
 * @returns {Promise<Object>} Report info with file path
 */
async function generateAndWriteReport(qualityReport, fixSummary = {}, options = {}) {
  try {
    // Generate report
    const { content, metadata } = await generateReport(
      qualityReport,
      fixSummary,
      options
    );

    // Write to file
    const filePath = await writeReport(content, {
      reportPath: options.reportPath,
      filename: options.filename,
      timestamp: options.timestamp
    });

    logger.info('Report generated and written', { filePath });

    return {
      content,
      metadata,
      filePath
    };
  } catch (error) {
    logger.error('Failed to generate and write report', { error: error.message });
    throw error;
  }
}

/**
 * Build report header section
 * @param {string} projectName - Project name
 * @param {number} totalTests - Total number of tests
 * @param {number} passRate - Pass rate percentage
 * @returns {string} Formatted header
 * @private
 */
function buildReportHeader(projectName, totalTests, passRate) {
  const timestamp = formatDisplayTime(new Date());

  let header = formatHeader('Test Quality Report', 1);
  header += '\n';

  header += formatKeyValue('Generated', timestamp);
  header += formatKeyValue('Test Suite', projectName);
  header += formatKeyValue('Total Tests', totalTests.toString());
  header += formatKeyValue('Pass Rate', `${passRate.toFixed(0)}% ${passRate === 100 ? '✓' : ''}`);
  header += '\n';

  return header;
}

/**
 * Generate summary-only report (lighter version)
 * @param {Object} qualityReport - Quality evaluation
 * @param {Object} fixSummary - Fix summary
 * @param {Object} options - Generation options
 * @returns {Promise<Object>} Generated summary report
 */
async function generateSummaryReport(qualityReport, fixSummary = {}, options = {}) {
  try {
    const {
      projectName = 'Test Suite',
      totalTests = 0,
      passRate = 100
    } = options;

    let report = buildReportHeader(projectName, totalTests, passRate);
    report += formatHorizontalRule();
    report += '\n';

    report += buildExecutiveSummary(qualityReport, fixSummary);
    report += formatHorizontalRule();
    report += '\n';

    // Quick stats
    report += formatHeader('Quick Stats', 2);
    report += '\n';
    report += formatKeyValue('Overall Grade', qualityReport.overallGrade);
    report += formatKeyValue('Tests Fixed', (fixSummary.fixedTests?.length || 0).toString());
    report += formatKeyValue('Tests Flagged', (fixSummary.problematicTests?.length || 0).toString());
    report += formatKeyValue('Total Issues', (qualityReport.summary?.totalIssues || 0).toString());
    report += '\n';

    report += buildActionItems(qualityReport);

    return {
      content: report,
      metadata: {
        projectName,
        totalTests,
        passRate,
        overallGrade: qualityReport.overallGrade,
        timestamp: new Date().toISOString(),
        type: 'summary'
      }
    };
  } catch (error) {
    logger.error('Failed to generate summary report', { error: error.message });
    throw new Error(`Failed to generate summary report: ${error.message}`);
  }
}

/**
 * Generate report for specific dimension only
 * @param {Object} qualityReport - Quality evaluation
 * @param {string} dimensionKey - Dimension to report on
 * @param {Object} options - Generation options
 * @returns {Promise<Object>} Generated dimension report
 */
async function generateDimensionReport(qualityReport, dimensionKey, options = {}) {
  try {
    const dimension = qualityReport.dimensions[dimensionKey];
    if (!dimension) {
      throw new Error(`Dimension not found: ${dimensionKey}`);
    }

    const {
      projectName = 'Test Suite'
    } = options;

    let report = formatHeader(`${getDimensionDisplayName(dimensionKey)} Analysis`, 1);
    report += '\n';
    report += formatKeyValue('Project', projectName);
    report += formatKeyValue('Generated', formatDisplayTime(new Date()));
    report += '\n';
    report += formatHorizontalRule();
    report += '\n';

    // Import dimension builder
    const { buildQualityAnalysis } = require('./sections/quality-analysis');

    // Build single dimension analysis (would need refactoring of buildQualityAnalysis to support this)
    report += formatKeyValue('Grade', dimension.grade);
    report += formatKeyValue('Status', dimension.status);
    report += '\n';

    if (dimension.metrics) {
      report += formatHeader('Metrics', 2);
      report += JSON.stringify(dimension.metrics, null, 2);
      report += '\n';
    }

    if (dimension.issues?.length > 0) {
      report += formatHeader('Issues', 2);
      dimension.issues.forEach(issue => {
        report += `- ${issue.message || issue}\n`;
      });
      report += '\n';
    }

    if (dimension.recommendations?.length > 0) {
      report += formatHeader('Recommendations', 2);
      dimension.recommendations.forEach(rec => {
        report += `- ${typeof rec === 'string' ? rec : rec.text}\n`;
      });
      report += '\n';
    }

    return {
      content: report,
      metadata: {
        projectName,
        dimension: dimensionKey,
        grade: dimension.grade,
        timestamp: new Date().toISOString(),
        type: 'dimension'
      }
    };
  } catch (error) {
    logger.error('Failed to generate dimension report', { error: error.message });
    throw new Error(`Failed to generate dimension report: ${error.message}`);
  }
}

/**
 * Get display name for dimension
 * @param {string} dimension - Dimension key
 * @returns {string} Display name
 * @private
 */
function getDimensionDisplayName(dimension) {
  const displayNames = {
    coverage: 'Code Coverage',
    performance: 'Performance',
    assertion: 'Assertion Quality',
    edgeCase: 'Edge Case Coverage',
    independence: 'Test Independence',
    maintainability: 'Test Maintainability'
  };

  return displayNames[dimension] || dimension;
}

module.exports = {
  generateReport,
  generateAndWriteReport,
  generateSummaryReport,
  generateDimensionReport
};
