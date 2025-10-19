/**
 * Unit tests for Table Formatter
 */

const {
  formatTable,
  formatKeyValueTable,
  formatMetricsTable,
  formatCoverageTable,
  formatPerformanceTable,
  Alignment
} = require('../../../../src/report/formatters/table-formatter');

describe('Table Formatter', () => {
  describe('formatTable', () => {
    it('should format simple table', () => {
      const result = formatTable({
        headers: ['Name', 'Age'],
        rows: [
          ['Alice', '30'],
          ['Bob', '25']
        ]
      });

      expect(result).toContain('| Name  | Age |');
      expect(result).toContain('| Alice | 30  |');
      expect(result).toContain('| Bob   | 25  |');
    });

    it('should format table with alignments', () => {
      const result = formatTable({
        headers: ['Item', 'Price'],
        rows: [['Apple', '$1.00']],
        alignments: [Alignment.LEFT, Alignment.RIGHT]
      });

      expect(result).toContain('|-----|-----:|');
    });

    it('should format table with center alignment', () => {
      const result = formatTable({
        headers: ['Status'],
        rows: [['Active']],
        alignments: [Alignment.CENTER]
      });

      expect(result).toContain(':------:');
    });

    it('should handle null and undefined values', () => {
      const result = formatTable({
        headers: ['Col1', 'Col2'],
        rows: [[null, undefined]]
      });

      expect(result).toContain('|      |      |');
    });

    it('should throw error if no headers', () => {
      expect(() => formatTable({ headers: [], rows: [] })).toThrow('Table must have at least one header');
    });

    it('should throw error if row has wrong column count', () => {
      expect(() => formatTable({
        headers: ['A', 'B'],
        rows: [['1', '2', '3']]
      })).toThrow('Row has 3 columns but expected 2');
    });
  });

  describe('formatKeyValueTable', () => {
    it('should format key-value pairs as table', () => {
      const data = {
        Name: 'Test',
        Version: '1.0.0',
        Status: 'Active'
      };

      const result = formatKeyValueTable(data);

      expect(result).toContain('| Key     | Value  |');
      expect(result).toContain('| Name    | Test   |');
      expect(result).toContain('| Version | 1.0.0  |');
      expect(result).toContain('| Status  | Active |');
    });

    it('should use custom headers', () => {
      const data = { Metric: 'Coverage' };
      const result = formatKeyValueTable(data, 'Property', 'Setting');

      expect(result).toContain('| Property | Setting  |');
    });
  });

  describe('formatMetricsTable', () => {
    it('should format metrics with percentages', () => {
      const metrics = [
        { name: 'Lines', value: 87.5, status: '✓' },
        { name: 'Branches', value: 82.0, status: '✓' }
      ];

      const result = formatMetricsTable(metrics);

      expect(result).toContain('| Metric   | Percentage | Status |');
      expect(result).toContain('| Lines    | 88%        | ✓      |');
      expect(result).toContain('| Branches | 82%        | ✓      |');
    });

    it('should throw error for empty metrics', () => {
      expect(() => formatMetricsTable([])).toThrow('Metrics must be a non-empty array');
    });
  });

  describe('formatCoverageTable', () => {
    it('should format coverage metrics', () => {
      const coverage = {
        lines: 87,
        branches: 82,
        functions: 91,
        statements: 86
      };

      const result = formatCoverageTable(coverage);

      expect(result).toContain('| Lines      | 87%        | ✓      |');
      expect(result).toContain('| Branches   | 82%        | ✓      |');
      expect(result).toContain('| Functions  | 91%        | ✓      |');
      expect(result).toContain('| Statements | 86%        | ✓      |');
    });

    it('should mark below-threshold coverage with X', () => {
      const coverage = {
        lines: 65,
        branches: 70,
        functions: 75,
        statements: 68
      };

      const thresholds = {
        lines: 80,
        branches: 80,
        functions: 80,
        statements: 80
      };

      const result = formatCoverageTable(coverage, thresholds);

      expect(result).toContain('| Lines      | 65%        | ✗      |');
      expect(result).toContain('| Branches   | 70%        | ✗      |');
    });

    it('should handle missing coverage values', () => {
      const coverage = {
        lines: 87
      };

      const result = formatCoverageTable(coverage);

      expect(result).toContain('| Branches   | 0%         | ✗      |');
    });
  });

  describe('formatPerformanceTable', () => {
    it('should format performance metrics', () => {
      const performance = {
        totalTime: 4200,
        avgTestTime: 17,
        slowestTest: 125,
        testCount: 247
      };

      const result = formatPerformanceTable(performance);

      expect(result).toContain('| Total suite time  | 4.2s  |');
      expect(result).toContain('| Average test time | 17ms  |');
      expect(result).toContain('| Slowest test      | 125ms |');
      expect(result).toContain('| Number of tests   | 247   |');
    });
  });

  describe('Alignment', () => {
    it('should export alignment constants', () => {
      expect(Alignment.LEFT).toBe('left');
      expect(Alignment.CENTER).toBe('center');
      expect(Alignment.RIGHT).toBe('right');
    });
  });
});
