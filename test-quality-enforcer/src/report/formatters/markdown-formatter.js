/**
 * Markdown Formatter - Utilities for generating markdown content
 *
 * Provides functions for formatting headers, lists, code blocks,
 * emphasis, and other markdown elements.
 */

/**
 * Format markdown header
 * @param {string} text - Header text
 * @param {number} level - Header level (1-6)
 * @returns {string} Formatted markdown header
 */
function formatHeader(text, level = 1) {
  if (level < 1 || level > 6) {
    throw new Error('Header level must be between 1 and 6');
  }

  const hashes = '#'.repeat(level);
  return `${hashes} ${text}\n`;
}

/**
 * Format horizontal rule
 * @returns {string} Markdown horizontal rule
 */
function formatHorizontalRule() {
  return '---\n';
}

/**
 * Format unordered list item
 * @param {string} text - List item text
 * @param {number} indentLevel - Indentation level (default: 0)
 * @returns {string} Formatted list item
 */
function formatListItem(text, indentLevel = 0) {
  const indent = '  '.repeat(indentLevel);
  return `${indent}- ${text}\n`;
}

/**
 * Format ordered list item
 * @param {string} text - List item text
 * @param {number} number - Item number
 * @param {number} indentLevel - Indentation level (default: 0)
 * @returns {string} Formatted numbered list item
 */
function formatNumberedListItem(text, number, indentLevel = 0) {
  const indent = '  '.repeat(indentLevel);
  return `${indent}${number}. ${text}\n`;
}

/**
 * Format array as unordered list
 * @param {string[]} items - Array of items
 * @param {number} indentLevel - Indentation level (default: 0)
 * @returns {string} Formatted list
 */
function formatList(items, indentLevel = 0) {
  if (!Array.isArray(items)) {
    throw new Error('Items must be an array');
  }

  return items.map(item => formatListItem(item, indentLevel)).join('');
}

/**
 * Format array as ordered list
 * @param {string[]} items - Array of items
 * @param {number} indentLevel - Indentation level (default: 0)
 * @returns {string} Formatted numbered list
 */
function formatNumberedList(items, indentLevel = 0) {
  if (!Array.isArray(items)) {
    throw new Error('Items must be an array');
  }

  return items.map((item, index) => formatNumberedListItem(item, index + 1, indentLevel)).join('');
}

/**
 * Format code block with language syntax highlighting
 * @param {string} code - Code content
 * @param {string} language - Language identifier (e.g., 'javascript', 'json')
 * @returns {string} Formatted code block
 */
function formatCodeBlock(code, language = '') {
  return `\`\`\`${language}\n${code}\n\`\`\`\n`;
}

/**
 * Format inline code
 * @param {string} text - Code text
 * @returns {string} Formatted inline code
 */
function formatInlineCode(text) {
  return `\`${text}\``;
}

/**
 * Format bold text
 * @param {string} text - Text to make bold
 * @returns {string} Formatted bold text
 */
function formatBold(text) {
  return `**${text}**`;
}

/**
 * Format italic text
 * @param {string} text - Text to make italic
 * @returns {string} Formatted italic text
 */
function formatItalic(text) {
  return `*${text}*`;
}

/**
 * Format link
 * @param {string} text - Link text
 * @param {string} url - Link URL
 * @returns {string} Formatted markdown link
 */
function formatLink(text, url) {
  return `[${text}](${url})`;
}

/**
 * Format blockquote
 * @param {string} text - Text to quote
 * @returns {string} Formatted blockquote
 */
function formatBlockquote(text) {
  const lines = text.split('\n');
  return lines.map(line => `> ${line}`).join('\n') + '\n';
}

/**
 * Format key-value pair (bold key, regular value)
 * @param {string} key - Key text
 * @param {string} value - Value text
 * @returns {string} Formatted key-value pair
 */
function formatKeyValue(key, value) {
  return `${formatBold(key)}: ${value}\n`;
}

/**
 * Format paragraph
 * @param {string} text - Paragraph text
 * @returns {string} Formatted paragraph with trailing newline
 */
function formatParagraph(text) {
  return `${text}\n\n`;
}

/**
 * Format checkmark symbol
 * @returns {string} Checkmark symbol
 */
function formatCheckmark() {
  return '✓';
}

/**
 * Format warning symbol
 * @returns {string} Warning symbol
 */
function formatWarning() {
  return '⚠';
}

/**
 * Format error/cross symbol
 * @returns {string} Cross symbol
 */
function formatCross() {
  return '✗';
}

/**
 * Format badge (like "Grade: A" in a visually distinct way)
 * @param {string} label - Badge label
 * @param {string} value - Badge value
 * @returns {string} Formatted badge
 */
function formatBadge(label, value) {
  return `${formatBold(label)}: ${value}`;
}

/**
 * Format grade with appropriate styling
 * @param {string} grade - Grade letter (A-F)
 * @returns {string} Formatted grade
 */
function formatGrade(grade) {
  const gradeSymbols = {
    A: '✓ A',
    B: '✓ B',
    C: 'C',
    D: '⚠ D',
    F: '✗ F'
  };

  return gradeSymbols[grade] || grade;
}

/**
 * Format status badge
 * @param {string} status - Status text (e.g., 'excellent', 'good', 'needs-improvement')
 * @returns {string} Formatted status
 */
function formatStatus(status) {
  const statusMap = {
    excellent: '✓ Excellent',
    good: '✓ Good',
    fair: 'Fair',
    'needs-improvement': '⚠ Needs Improvement',
    critical: '✗ Critical'
  };

  return statusMap[status] || status;
}

/**
 * Format percentage
 * @param {number} value - Percentage value (0-100)
 * @param {number} decimals - Number of decimal places (default: 0)
 * @returns {string} Formatted percentage
 */
function formatPercentage(value, decimals = 0) {
  return `${value.toFixed(decimals)}%`;
}

/**
 * Format number with commas for readability
 * @param {number} value - Number to format
 * @returns {string} Formatted number
 */
function formatNumber(value) {
  return value.toLocaleString('en-US');
}

/**
 * Escape special markdown characters
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeMarkdown(text) {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/#/g, '\\#')
    .replace(/\+/g, '\\+')
    .replace(/-/g, '\\-')
    .replace(/\./g, '\\.')
    .replace(/!/g, '\\!');
}

/**
 * Format section with header and content
 * @param {string} title - Section title
 * @param {string} content - Section content
 * @param {number} headerLevel - Header level (default: 2)
 * @returns {string} Formatted section
 */
function formatSection(title, content, headerLevel = 2) {
  return formatHeader(title, headerLevel) + '\n' + content + '\n';
}

module.exports = {
  formatHeader,
  formatHorizontalRule,
  formatListItem,
  formatNumberedListItem,
  formatList,
  formatNumberedList,
  formatCodeBlock,
  formatInlineCode,
  formatBold,
  formatItalic,
  formatLink,
  formatBlockquote,
  formatKeyValue,
  formatParagraph,
  formatCheckmark,
  formatWarning,
  formatCross,
  formatBadge,
  formatGrade,
  formatStatus,
  formatPercentage,
  formatNumber,
  escapeMarkdown,
  formatSection
};
