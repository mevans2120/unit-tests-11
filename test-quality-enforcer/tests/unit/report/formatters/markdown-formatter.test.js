/**
 * Unit tests for Markdown Formatter
 */

const {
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
} = require('../../../../src/report/formatters/markdown-formatter');

describe('Markdown Formatter', () => {
  describe('formatHeader', () => {
    it('should format level 1 header', () => {
      expect(formatHeader('Title', 1)).toBe('# Title\n');
    });

    it('should format level 2 header', () => {
      expect(formatHeader('Subtitle', 2)).toBe('## Subtitle\n');
    });

    it('should format level 6 header', () => {
      expect(formatHeader('Small', 6)).toBe('###### Small\n');
    });

    it('should throw error for invalid level', () => {
      expect(() => formatHeader('Test', 0)).toThrow('Header level must be between 1 and 6');
      expect(() => formatHeader('Test', 7)).toThrow('Header level must be between 1 and 6');
    });
  });

  describe('formatHorizontalRule', () => {
    it('should return horizontal rule', () => {
      expect(formatHorizontalRule()).toBe('---\n');
    });
  });

  describe('formatListItem', () => {
    it('should format unordered list item', () => {
      expect(formatListItem('Item')).toBe('- Item\n');
    });

    it('should format indented list item', () => {
      expect(formatListItem('Nested', 1)).toBe('  - Nested\n');
    });

    it('should format deeply nested list item', () => {
      expect(formatListItem('Deep', 2)).toBe('    - Deep\n');
    });
  });

  describe('formatNumberedListItem', () => {
    it('should format numbered list item', () => {
      expect(formatNumberedListItem('First', 1)).toBe('1. First\n');
    });

    it('should format indented numbered item', () => {
      expect(formatNumberedListItem('Nested', 2, 1)).toBe('  2. Nested\n');
    });
  });

  describe('formatList', () => {
    it('should format array as list', () => {
      const items = ['Item 1', 'Item 2', 'Item 3'];
      const expected = '- Item 1\n- Item 2\n- Item 3\n';
      expect(formatList(items)).toBe(expected);
    });

    it('should format empty array', () => {
      expect(formatList([])).toBe('');
    });

    it('should throw error for non-array', () => {
      expect(() => formatList('not an array')).toThrow('Items must be an array');
    });
  });

  describe('formatNumberedList', () => {
    it('should format array as numbered list', () => {
      const items = ['First', 'Second', 'Third'];
      const expected = '1. First\n2. Second\n3. Third\n';
      expect(formatNumberedList(items)).toBe(expected);
    });
  });

  describe('formatCodeBlock', () => {
    it('should format code block with language', () => {
      const code = 'const x = 1;';
      const expected = '```javascript\nconst x = 1;\n```\n';
      expect(formatCodeBlock(code, 'javascript')).toBe(expected);
    });

    it('should format code block without language', () => {
      const code = 'some code';
      const expected = '```\nsome code\n```\n';
      expect(formatCodeBlock(code)).toBe(expected);
    });
  });

  describe('formatInlineCode', () => {
    it('should format inline code', () => {
      expect(formatInlineCode('variable')).toBe('`variable`');
    });
  });

  describe('formatBold', () => {
    it('should format bold text', () => {
      expect(formatBold('Important')).toBe('**Important**');
    });
  });

  describe('formatItalic', () => {
    it('should format italic text', () => {
      expect(formatItalic('Emphasis')).toBe('*Emphasis*');
    });
  });

  describe('formatLink', () => {
    it('should format markdown link', () => {
      expect(formatLink('Google', 'https://google.com')).toBe('[Google](https://google.com)');
    });
  });

  describe('formatBlockquote', () => {
    it('should format single line blockquote', () => {
      expect(formatBlockquote('Quote')).toBe('> Quote\n');
    });

    it('should format multi-line blockquote', () => {
      const text = 'Line 1\nLine 2';
      const expected = '> Line 1\n> Line 2\n';
      expect(formatBlockquote(text)).toBe(expected);
    });
  });

  describe('formatKeyValue', () => {
    it('should format key-value pair', () => {
      expect(formatKeyValue('Name', 'John')).toBe('**Name**: John\n');
    });
  });

  describe('formatParagraph', () => {
    it('should format paragraph with double newline', () => {
      expect(formatParagraph('Text')).toBe('Text\n\n');
    });
  });

  describe('formatCheckmark', () => {
    it('should return checkmark symbol', () => {
      expect(formatCheckmark()).toBe('✓');
    });
  });

  describe('formatWarning', () => {
    it('should return warning symbol', () => {
      expect(formatWarning()).toBe('⚠');
    });
  });

  describe('formatCross', () => {
    it('should return cross symbol', () => {
      expect(formatCross()).toBe('✗');
    });
  });

  describe('formatBadge', () => {
    it('should format badge', () => {
      expect(formatBadge('Status', 'Active')).toBe('**Status**: Active');
    });
  });

  describe('formatGrade', () => {
    it('should format A grade', () => {
      expect(formatGrade('A')).toBe('✓ A');
    });

    it('should format B grade', () => {
      expect(formatGrade('B')).toBe('✓ B');
    });

    it('should format C grade', () => {
      expect(formatGrade('C')).toBe('C');
    });

    it('should format D grade', () => {
      expect(formatGrade('D')).toBe('⚠ D');
    });

    it('should format F grade', () => {
      expect(formatGrade('F')).toBe('✗ F');
    });
  });

  describe('formatStatus', () => {
    it('should format excellent status', () => {
      expect(formatStatus('excellent')).toBe('✓ Excellent');
    });

    it('should format good status', () => {
      expect(formatStatus('good')).toBe('✓ Good');
    });

    it('should format needs-improvement status', () => {
      expect(formatStatus('needs-improvement')).toBe('⚠ Needs Improvement');
    });
  });

  describe('formatPercentage', () => {
    it('should format percentage without decimals', () => {
      expect(formatPercentage(87.5)).toBe('88%');
    });

    it('should format percentage with decimals', () => {
      expect(formatPercentage(87.5, 1)).toBe('87.5%');
    });
  });

  describe('formatNumber', () => {
    it('should format number with commas', () => {
      expect(formatNumber(1000)).toBe('1,000');
      expect(formatNumber(1000000)).toBe('1,000,000');
    });
  });

  describe('escapeMarkdown', () => {
    it('should escape special markdown characters', () => {
      expect(escapeMarkdown('*bold*')).toBe('\\*bold\\*');
      expect(escapeMarkdown('[link]')).toBe('\\[link\\]');
      expect(escapeMarkdown('`code`')).toBe('\\`code\\`');
    });
  });

  describe('formatSection', () => {
    it('should format section with header and content', () => {
      const content = 'Section content';
      const expected = '## Title\n\nSection content\n';
      expect(formatSection('Title', content, 2)).toBe(expected);
    });
  });
});
