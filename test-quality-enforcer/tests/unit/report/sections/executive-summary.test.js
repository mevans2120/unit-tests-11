/**
 * Unit tests for Executive Summary Section Builder
 */

const { buildExecutiveSummary } = require('../../../../src/report/sections/executive-summary');

describe('Executive Summary Section Builder', () => {
  const mockQualityReport = {
    overallGrade: 'B',
    overallScore: 85,
    overallStatus: 'good',
    dimensions: {
      coverage: { grade: 'A', score: 92 },
      performance: { grade: 'A', score: 95 },
      assertion: { grade: 'A', score: 89 },
      edgeCase: { grade: 'C', score: 75 },
      independence: { grade: 'C', score: 72 },
      maintainability: { grade: 'B', score: 83 }
    },
    summary: {
      totalIssues: 8,
      criticalIssues: 0,
      strengths: [
        { dimension: 'coverage', grade: 'A' },
        { dimension: 'performance', grade: 'A' }
      ],
      weaknesses: [
        { dimension: 'edgeCase', grade: 'C' },
        { dimension: 'independence', grade: 'C' }
      ]
    }
  };

  const mockFixSummary = {
    fixedTests: [
      { testId: 'test1', fixDescription: 'Fixed assertion' },
      { testId: 'test2', fixDescription: 'Added await' },
      { testId: 'test3', fixDescription: 'Fixed mock' }
    ],
    problematicTests: [
      { testId: 'flaky-test', category: 'flaky' },
      { testId: 'impl-test', category: 'implementation-details' },
      { testId: 'dup-test', category: 'duplicate' }
    ]
  };

  it('should build executive summary section', () => {
    const result = buildExecutiveSummary(mockQualityReport, mockFixSummary);

    expect(result).toContain('## Executive Summary');
    expect(result).toContain('**Overall Grade**: ✓ B');
  });

  it('should include overall assessment', () => {
    const result = buildExecutiveSummary(mockQualityReport, mockFixSummary);

    expect(result).toContain('good overall quality');
  });

  it('should mention fixed tests', () => {
    const result = buildExecutiveSummary(mockQualityReport, mockFixSummary);

    expect(result).toContain('3 tests');
    expect(result).toContain('passing');
  });

  it('should mention problematic tests', () => {
    const result = buildExecutiveSummary(mockQualityReport, mockFixSummary);

    expect(result).toContain('3 tests were flagged');
  });

  it('should mention improvement areas', () => {
    const result = buildExecutiveSummary(mockQualityReport, mockFixSummary);

    expect(result).toContain('edge case coverage');
    expect(result).toContain('test independence');
  });

  it('should handle excellent grade', () => {
    const excellentReport = {
      ...mockQualityReport,
      overallGrade: 'A',
      overallStatus: 'excellent'
    };

    const result = buildExecutiveSummary(excellentReport, {});

    expect(result).toContain('excellent overall quality');
  });

  it('should handle poor grade', () => {
    const poorReport = {
      ...mockQualityReport,
      overallGrade: 'F',
      overallStatus: 'needs-improvement',
      summary: {
        ...mockQualityReport.summary,
        weaknesses: [
          { dimension: 'coverage', grade: 'F' }
        ]
      }
    };

    const result = buildExecutiveSummary(poorReport, {});

    expect(result).toContain('requires significant refactoring');
  });

  it('should handle no fixes or problematic tests', () => {
    const result = buildExecutiveSummary(mockQualityReport, {
      fixedTests: [],
      problematicTests: []
    });

    expect(result).toContain('## Executive Summary');
    expect(result).not.toContain('flagged');
  });
});
