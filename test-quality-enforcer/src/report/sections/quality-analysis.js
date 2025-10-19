/**
 * Quality Analysis Section Builder
 *
 * Generates the quality analysis section with all 6 dimensions,
 * including grades, metrics, issues, and recommendations.
 */

const {
  formatHeader,
  formatKeyValue,
  formatListItem,
  formatBold,
  formatGrade,
  formatStatus,
  formatCodeBlock
} = require('../formatters/markdown-formatter');
const {
  formatCoverageTable,
  formatPerformanceTable,
  formatTable,
  Alignment
} = require('../formatters/table-formatter');

/**
 * Build complete quality analysis section
 * @param {Object} qualityReport - Quality evaluation report
 * @returns {string} Formatted quality analysis section
 */
function buildQualityAnalysis(qualityReport) {
  const { dimensions } = qualityReport;

  let section = formatHeader('Quality Analysis', 2);
  section += '\n';

  // Build each dimension section
  const dimensionBuilders = [
    { key: 'coverage', title: 'Code Coverage', builder: buildCoverageDimension },
    { key: 'independence', title: 'Test Independence/Isolation', builder: buildIndependenceDimension },
    { key: 'assertion', title: 'Assertion Quality', builder: buildAssertionDimension },
    { key: 'edgeCase', title: 'Edge Case Coverage', builder: buildEdgeCaseDimension },
    { key: 'maintainability', title: 'Test Maintainability', builder: buildMaintainabilityDimension },
    { key: 'performance', title: 'Performance', builder: buildPerformanceDimension }
  ];

  dimensionBuilders.forEach(({ key, title, builder }, index) => {
    const dimension = dimensions[key];
    if (dimension) {
      section += builder(title, dimension, index + 1);
      section += '\n';
    }
  });

  return section;
}

/**
 * Build coverage dimension section
 * @param {string} title - Section title
 * @param {Object} dimension - Coverage dimension result
 * @param {number} number - Dimension number (1-6)
 * @returns {string} Formatted section
 * @private
 */
function buildCoverageDimension(title, dimension, number) {
  let section = formatHeader(`${number}. ${title}`, 3);
  section += formatKeyValue('Grade', formatGrade(dimension.grade));
  section += '\n';

  // Coverage metrics table
  if (dimension.metrics) {
    section += formatCoverageTable(
      dimension.metrics,
      dimension.thresholds || {}
    );
    section += '\n';
  }

  // Low coverage files
  if (dimension.metrics?.lowCoverageFiles?.length > 0) {
    section += formatBold('Low Coverage Files') + ':\n';
    dimension.metrics.lowCoverageFiles.forEach(file => {
      section += formatListItem(
        `\`${file.file}\` - ${file.coverage}% coverage - ${file.reason || 'Needs more tests'}`
      );
    });
    section += '\n';
  }

  // Recommendations
  section += buildRecommendations(dimension.recommendations);

  return section;
}

/**
 * Build independence dimension section
 * @param {string} title - Section title
 * @param {Object} dimension - Independence dimension result
 * @param {number} number - Dimension number
 * @returns {string} Formatted section
 * @private
 */
function buildIndependenceDimension(title, dimension, number) {
  let section = formatHeader(`${number}. ${title}`, 3);
  section += formatKeyValue('Grade', formatGrade(dimension.grade));
  section += '\n';

  section += formatKeyValue('Status', formatStatus(dimension.status));
  section += '\n';

  // Issues
  if (dimension.issues?.length > 0) {
    section += formatBold('Issues Found') + ':\n';
    dimension.issues.forEach(issue => {
      section += formatListItem(issue.message || issue);
    });
    section += '\n';
  }

  // Recommendations
  section += buildRecommendations(dimension.recommendations);

  return section;
}

/**
 * Build assertion dimension section
 * @param {string} title - Section title
 * @param {Object} dimension - Assertion dimension result
 * @param {number} number - Dimension number
 * @returns {string} Formatted section
 * @private
 */
function buildAssertionDimension(title, dimension, number) {
  let section = formatHeader(`${number}. ${title}`, 3);
  section += formatKeyValue('Grade', formatGrade(dimension.grade));
  section += '\n';

  // Assertion distribution
  if (dimension.metrics) {
    section += formatBold('Assertion Distribution') + ':\n';
    const metrics = dimension.metrics;

    if (metrics.specificAssertions !== undefined) {
      section += formatListItem(`Specific assertions: ${metrics.specificAssertions}%`);
    }
    if (metrics.genericAssertions !== undefined) {
      section += formatListItem(`Generic assertions: ${metrics.genericAssertions}%`);
    }
    if (metrics.weakAssertions !== undefined) {
      section += formatListItem(`Weak assertions: ${metrics.weakAssertions}%`);
    }
    section += '\n';
  }

  // Weak assertions identified
  if (dimension.issues?.length > 0) {
    section += formatBold('Weak Assertions Identified') + ':\n';
    dimension.issues.forEach(issue => {
      section += formatListItem(issue.message || issue);
    });
    section += '\n';
  }

  // Recommendations
  section += buildRecommendations(dimension.recommendations);

  return section;
}

/**
 * Build edge case dimension section
 * @param {string} title - Section title
 * @param {Object} dimension - Edge case dimension result
 * @param {number} number - Dimension number
 * @returns {string} Formatted section
 * @private
 */
function buildEdgeCaseDimension(title, dimension, number) {
  let section = formatHeader(`${number}. ${title}`, 3);
  section += formatKeyValue('Grade', formatGrade(dimension.grade));
  section += '\n';

  section += formatKeyValue('Coverage Assessment', formatStatus(dimension.status));
  section += '\n';

  // Well-covered areas
  if (dimension.metrics?.wellCoveredAreas?.length > 0) {
    section += formatBold('Well-Covered Areas') + ':\n';
    dimension.metrics.wellCoveredAreas.forEach(area => {
      section += formatListItem(area);
    });
    section += '\n';
  }

  // Missing edge cases
  if (dimension.issues?.length > 0) {
    section += formatBold('Missing Edge Cases') + ':\n';
    dimension.issues.forEach(issue => {
      section += formatListItem(issue.message || issue);
    });
    section += '\n';
  }

  // Recommendations with code examples
  section += buildRecommendations(dimension.recommendations, true);

  return section;
}

/**
 * Build maintainability dimension section
 * @param {string} title - Section title
 * @param {Object} dimension - Maintainability dimension result
 * @param {number} number - Dimension number
 * @returns {string} Formatted section
 * @private
 */
function buildMaintainabilityDimension(title, dimension, number) {
  let section = formatHeader(`${number}. ${title}`, 3);
  section += formatKeyValue('Grade', formatGrade(dimension.grade));
  section += '\n';

  // Metrics
  if (dimension.metrics) {
    section += formatBold('Metrics') + ':\n';
    const m = dimension.metrics;

    if (m.averageTestLength !== undefined) {
      section += formatListItem(`Average test length: ${m.averageTestLength} lines`);
    }
    if (m.testsOver50Lines !== undefined) {
      section += formatListItem(`Tests >50 lines: ${m.testsOver50Lines}`);
    }
    if (m.duplicateCodePercentage !== undefined) {
      section += formatListItem(`Duplicate test code: ${m.duplicateCodePercentage > 20 ? 'High' : m.duplicateCodePercentage > 10 ? 'Medium' : 'Low'}`);
    }
    section += '\n';
  }

  // Strengths
  if (dimension.metrics?.strengths?.length > 0) {
    section += formatBold('Strengths') + ':\n';
    dimension.metrics.strengths.forEach(strength => {
      section += formatListItem(strength);
    });
    section += '\n';
  }

  // Areas for improvement
  if (dimension.issues?.length > 0) {
    section += formatBold('Areas for Improvement') + ':\n';
    dimension.issues.forEach(issue => {
      section += formatListItem(issue.message || issue);
    });
    section += '\n';
  }

  // Recommendations
  section += buildRecommendations(dimension.recommendations);

  return section;
}

/**
 * Build performance dimension section
 * @param {string} title - Section title
 * @param {Object} dimension - Performance dimension result
 * @param {number} number - Dimension number
 * @returns {string} Formatted section
 * @private
 */
function buildPerformanceDimension(title, dimension, number) {
  let section = formatHeader(`${number}. ${title}`, 3);
  section += formatKeyValue('Grade', formatGrade(dimension.grade));
  section += '\n';

  // Performance metrics table
  if (dimension.metrics) {
    section += formatBold('Metrics') + ':\n';
    section += formatPerformanceTable(dimension.metrics);
    section += '\n';
  }

  // Slow tests
  if (dimension.metrics?.slowTests?.length > 0) {
    section += formatBold('Slow Tests (>1000ms)') + ':\n';
    dimension.metrics.slowTests.forEach(test => {
      section += formatListItem(`\`${test.name}\` - ${test.duration}ms`);
    });
    section += '\n';
  } else {
    section += formatBold('Slow Tests (>1000ms)') + ':\n';
    section += 'None ✓\n\n';
  }

  // Optimization opportunities
  if (dimension.recommendations?.length > 0) {
    section += formatBold('Optimization Opportunities') + ':\n';
    dimension.recommendations.forEach(rec => {
      section += formatListItem(rec);
    });
    section += '\n';
  }

  return section;
}

/**
 * Build recommendations list
 * @param {Array} recommendations - Array of recommendation strings
 * @param {boolean} includeCodeExamples - Whether to include code examples
 * @returns {string} Formatted recommendations
 * @private
 */
function buildRecommendations(recommendations, includeCodeExamples = false) {
  if (!recommendations || recommendations.length === 0) {
    return '';
  }

  let section = formatBold('Recommendations') + ':\n';

  recommendations.forEach(rec => {
    if (typeof rec === 'string') {
      section += formatListItem(rec);
    } else if (rec.text) {
      section += formatListItem(rec.text);

      // Add code example if provided
      if (includeCodeExamples && rec.codeExample) {
        section += formatCodeBlock(rec.codeExample, 'javascript');
      }
    }
  });

  section += '\n';

  return section;
}

module.exports = {
  buildQualityAnalysis
};
