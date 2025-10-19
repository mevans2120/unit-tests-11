/**
 * Action Items Section Builder
 *
 * Generates the action items section with prioritized
 * recommendations (High/Medium/Low priority).
 */

const {
  formatHeader,
  formatNumberedListItem,
  formatBold
} = require('../formatters/markdown-formatter');
const { getPrioritizedActionItems } = require('../../quality/quality-orchestrator');

/**
 * Build action items section
 * @param {Object} qualityReport - Quality evaluation report
 * @returns {string} Formatted action items section
 */
function buildActionItems(qualityReport) {
  // Get prioritized action items from quality orchestrator
  const actionItems = getPrioritizedActionItems(qualityReport);

  let section = formatHeader('Action Items', 2);
  section += '\n';

  // High priority items
  if (actionItems.high.length > 0) {
    section += formatHeader('High Priority', 3);
    actionItems.high.forEach((item, index) => {
      section += formatNumberedListItem(formatActionItem(item), index + 1);
    });
    section += '\n';
  }

  // Medium priority items
  if (actionItems.medium.length > 0) {
    section += formatHeader('Medium Priority', 3);
    actionItems.medium.forEach((item, index) => {
      section += formatNumberedListItem(formatActionItem(item), index + 1);
    });
    section += '\n';
  }

  // Low priority items
  if (actionItems.low.length > 0) {
    section += formatHeader('Low Priority', 3);
    actionItems.low.forEach((item, index) => {
      section += formatNumberedListItem(formatActionItem(item), index + 1);
    });
    section += '\n';
  }

  // If no action items
  if (actionItems.total === 0) {
    section += 'No action items - test suite is in excellent condition!\n\n';
  }

  return section;
}

/**
 * Format a single action item
 * @param {Object} item - Action item object
 * @param {string} item.message - Item message
 * @param {string} item.dimension - Related dimension
 * @param {string} item.recommendation - Recommendation text
 * @returns {string} Formatted action item text
 * @private
 */
function formatActionItem(item) {
  let text = item.message;

  // Add recommendation if different from message
  if (item.recommendation && item.recommendation !== item.message) {
    text += ` - ${item.recommendation}`;
  }

  return text;
}

/**
 * Build action items with custom categorization
 * @param {Array} customActionItems - Custom action item list
 * @returns {string} Formatted action items section
 */
function buildCustomActionItems(customActionItems) {
  const grouped = {
    high: [],
    medium: [],
    low: []
  };

  // Group items by priority
  customActionItems.forEach(item => {
    const priority = (item.priority || 'medium').toLowerCase();
    if (grouped[priority]) {
      grouped[priority].push(item);
    } else {
      grouped.medium.push(item);
    }
  });

  let section = formatHeader('Action Items', 2);
  section += '\n';

  // High priority items
  if (grouped.high.length > 0) {
    section += formatHeader('High Priority', 3);
    grouped.high.forEach((item, index) => {
      const text = item.description || item.text || item.message || String(item);
      section += formatNumberedListItem(text, index + 1);
    });
    section += '\n';
  }

  // Medium priority items
  if (grouped.medium.length > 0) {
    section += formatHeader('Medium Priority', 3);
    grouped.medium.forEach((item, index) => {
      const text = item.description || item.text || item.message || String(item);
      section += formatNumberedListItem(text, index + 1);
    });
    section += '\n';
  }

  // Low priority items
  if (grouped.low.length > 0) {
    section += formatHeader('Low Priority', 3);
    grouped.low.forEach((item, index) => {
      const text = item.description || item.text || item.message || String(item);
      section += formatNumberedListItem(text, index + 1);
    });
    section += '\n';
  }

  // If no action items
  const total = grouped.high.length + grouped.medium.length + grouped.low.length;
  if (total === 0) {
    section += 'No action items - test suite is in excellent condition!\n\n';
  }

  return section;
}

/**
 * Generate action items from quality report issues
 * @param {Object} qualityReport - Quality evaluation report
 * @returns {Array} Action items with priority
 */
function generateActionItemsFromIssues(qualityReport) {
  const actionItems = [];
  const { dimensions } = qualityReport;

  // Extract action items from each dimension
  Object.entries(dimensions).forEach(([dimensionKey, dimension]) => {
    const issues = dimension.issues || [];
    const recommendations = dimension.recommendations || [];

    // Convert issues to action items
    issues.forEach((issue, index) => {
      const recommendation = recommendations[index] || 'Review and address this issue';

      actionItems.push({
        priority: mapSeverityToPriority(issue.severity),
        dimension: dimensionKey,
        message: issue.message || String(issue),
        recommendation: typeof recommendation === 'string' ? recommendation : recommendation.text
      });
    });
  });

  return actionItems;
}

/**
 * Map issue severity to priority level
 * @param {string} severity - Issue severity (high/medium/low)
 * @returns {string} Priority level
 * @private
 */
function mapSeverityToPriority(severity) {
  const mapping = {
    high: 'high',
    medium: 'medium',
    low: 'low',
    critical: 'high'
  };

  return mapping[severity] || 'medium';
}

module.exports = {
  buildActionItems,
  buildCustomActionItems,
  generateActionItemsFromIssues
};
