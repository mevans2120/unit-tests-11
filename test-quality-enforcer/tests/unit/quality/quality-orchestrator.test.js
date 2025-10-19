/**
 * Unit tests for quality orchestrator
 */

const {
  evaluateQuality,
  getPrioritizedActionItems,
  generateExecutiveSummary
} = require('../../../src/quality/quality-orchestrator');

// Mock all evaluators
jest.mock('../../../src/quality/evaluators/coverage-evaluator');
jest.mock('../../../src/quality/evaluators/performance-evaluator');
jest.mock('../../../src/quality/evaluators/assertion-evaluator');
jest.mock('../../../src/quality/evaluators/edge-case-evaluator');
jest.mock('../../../src/quality/evaluators/independence-evaluator');
jest.mock('../../../src/quality/evaluators/maintainability-evaluator');

const { evaluateCoverage } = require('../../../src/quality/evaluators/coverage-evaluator');
const { evaluatePerformance } = require('../../../src/quality/evaluators/performance-evaluator');
const { evaluateAssertionQuality } = require('../../../src/quality/evaluators/assertion-evaluator');
const { evaluateEdgeCaseCoverage } = require('../../../src/quality/evaluators/edge-case-evaluator');
const { evaluateIndependence } = require('../../../src/quality/evaluators/independence-evaluator');
const { evaluateMaintainability } = require('../../../src/quality/evaluators/maintainability-evaluator');

describe('Quality Orchestrator', () => {
  const mockConfig = {
    coverageThresholds: { lines: 80, branches: 80, functions: 80, statements: 80 },
    performanceThresholds: { maxSuiteTime: 30000, maxTestTime: 1000 }
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('evaluateQuality', () => {
    test('should run all evaluators and return complete report', async () => {
      // Mock all evaluators to return A grades
      evaluateCoverage.mockResolvedValue({
        dimension: 'coverage',
        grade: 'A',
        status: 'excellent',
        metrics: { lines: 95, branches: 95 },
        issues: [],
        recommendations: [],
        score: 95
      });

      evaluatePerformance.mockResolvedValue({
        dimension: 'performance',
        grade: 'A',
        status: 'excellent',
        metrics: { totalTime: 3000, avgTestTime: 50 },
        issues: [],
        recommendations: [],
        score: 95
      });

      evaluateAssertionQuality.mockResolvedValue({
        dimension: 'assertion',
        grade: 'A',
        status: 'excellent',
        metrics: { specificPercentage: 95 },
        issues: [],
        recommendations: [],
        score: 95
      });

      evaluateEdgeCaseCoverage.mockResolvedValue({
        dimension: 'edge-case',
        grade: 'A',
        status: 'excellent',
        metrics: { coveragePercentage: 95 },
        issues: [],
        recommendations: [],
        score: 95
      });

      evaluateIndependence.mockResolvedValue({
        dimension: 'independence',
        grade: 'A',
        status: 'excellent',
        metrics: { orderDependencies: 0 },
        issues: [],
        recommendations: [],
        score: 95
      });

      evaluateMaintainability.mockResolvedValue({
        dimension: 'maintainability',
        grade: 'A',
        status: 'excellent',
        metrics: { avgComplexity: 3 },
        issues: [],
        recommendations: [],
        score: 95
      });

      const result = await evaluateQuality('/test/path', mockConfig);

      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('overallGrade');
      expect(result).toHaveProperty('overallScore');
      expect(result).toHaveProperty('dimensions');
      expect(result.overallGrade).toBe('A');
      expect(result.overallScore).toBeGreaterThanOrEqual(90);
    });

    test('should handle mixed grades correctly', async () => {
      evaluateCoverage.mockResolvedValue({
        dimension: 'coverage',
        grade: 'B',
        status: 'good',
        metrics: {},
        issues: [],
        recommendations: [],
        score: 85
      });

      evaluatePerformance.mockResolvedValue({
        dimension: 'performance',
        grade: 'C',
        status: 'fair',
        metrics: {},
        issues: [],
        recommendations: [],
        score: 75
      });

      evaluateAssertionQuality.mockResolvedValue({
        dimension: 'assertion',
        grade: 'A',
        status: 'excellent',
        metrics: {},
        issues: [],
        recommendations: [],
        score: 95
      });

      evaluateEdgeCaseCoverage.mockResolvedValue({
        dimension: 'edge-case',
        grade: 'D',
        status: 'needs-improvement',
        metrics: {},
        issues: [],
        recommendations: [],
        score: 65
      });

      evaluateIndependence.mockResolvedValue({
        dimension: 'independence',
        grade: 'B',
        status: 'good',
        metrics: {},
        issues: [],
        recommendations: [],
        score: 85
      });

      evaluateMaintainability.mockResolvedValue({
        dimension: 'maintainability',
        grade: 'C',
        status: 'fair',
        metrics: {},
        issues: [],
        recommendations: [],
        score: 75
      });

      const result = await evaluateQuality('/test/path', mockConfig);

      expect(result.overallGrade).toBeDefined();
      expect(['A', 'B', 'C', 'D', 'F']).toContain(result.overallGrade);
    });

    test('should aggregate issues from all dimensions', async () => {
      const mockIssues = [
        { severity: 'high', message: 'Test issue 1' },
        { severity: 'medium', message: 'Test issue 2' }
      ];

      evaluateCoverage.mockResolvedValue({
        dimension: 'coverage',
        grade: 'C',
        status: 'fair',
        metrics: {},
        issues: mockIssues,
        recommendations: [],
        score: 75
      });

      // Mock other evaluators with no issues
      [
        evaluatePerformance,
        evaluateAssertionQuality,
        evaluateEdgeCaseCoverage,
        evaluateIndependence,
        evaluateMaintainability
      ].forEach(mock => {
        mock.mockResolvedValue({
          dimension: 'test',
          grade: 'A',
          status: 'excellent',
          metrics: {},
          issues: [],
          recommendations: [],
          score: 95
        });
      });

      const result = await evaluateQuality('/test/path', mockConfig);

      expect(result.summary.totalIssues).toBeGreaterThan(0);
      expect(result.summary.criticalIssues).toBeGreaterThanOrEqual(0);
    });

    test('should handle evaluator failures gracefully', async () => {
      evaluateCoverage.mockRejectedValue(new Error('Coverage failed'));

      // Mock other evaluators to succeed
      [
        evaluatePerformance,
        evaluateAssertionQuality,
        evaluateEdgeCaseCoverage,
        evaluateIndependence,
        evaluateMaintainability
      ].forEach(mock => {
        mock.mockResolvedValue({
          dimension: 'test',
          grade: 'A',
          status: 'excellent',
          metrics: {},
          issues: [],
          recommendations: [],
          score: 95
        });
      });

      const result = await evaluateQuality('/test/path', mockConfig);

      // Should still return a result with F for failed dimension
      expect(result).toHaveProperty('dimensions');
      expect(result.dimensions.coverage.grade).toBe('F');
      expect(result.dimensions.coverage.error).toBeDefined();
    });
  });

  describe('getPrioritizedActionItems', () => {
    test('should prioritize high severity issues', () => {
      const mockReport = {
        dimensions: {
          coverage: {
            issues: [
              {
                severity: 'high',
                message: 'Critical coverage issue',
                description: 'Fix immediately'
              }
            ],
            recommendations: ['Add more tests']
          },
          performance: {
            issues: [
              {
                severity: 'low',
                message: 'Minor performance issue',
                description: 'Can wait'
              }
            ],
            recommendations: ['Optimize tests']
          }
        }
      };

      const actionItems = getPrioritizedActionItems(mockReport);

      expect(actionItems.high.length).toBeGreaterThan(0);
      expect(actionItems.low.length).toBeGreaterThan(0);
      expect(actionItems.total).toBe(2);
    });

    test('should return empty arrays when no issues', () => {
      const mockReport = {
        dimensions: {
          coverage: {
            issues: [],
            recommendations: []
          }
        }
      };

      const actionItems = getPrioritizedActionItems(mockReport);

      expect(actionItems.high).toEqual([]);
      expect(actionItems.medium).toEqual([]);
      expect(actionItems.low).toEqual([]);
      expect(actionItems.total).toBe(0);
    });
  });

  describe('generateExecutiveSummary', () => {
    test('should generate executive summary with all required fields', () => {
      const mockReport = {
        overallGrade: 'A',
        overallScore: 95,
        overallStatus: 'excellent',
        summary: {
          totalIssues: 0,
          criticalIssues: 0,
          strengths: [{ dimension: 'coverage', grade: 'A' }],
          weaknesses: []
        },
        dimensions: {
          coverage: {
            grade: 'A',
            score: 95,
            issues: []
          }
        }
      };

      const summary = generateExecutiveSummary(mockReport);

      expect(summary).toHaveProperty('overallGrade');
      expect(summary).toHaveProperty('overallScore');
      expect(summary).toHaveProperty('status');
      expect(summary).toHaveProperty('totalIssues');
      expect(summary).toHaveProperty('strengths');
      expect(summary).toHaveProperty('weaknesses');
      expect(summary).toHaveProperty('testSuiteHealth');
      expect(summary.overallGrade).toBe('A');
    });

    test('should identify top priority for improvement', () => {
      const mockReport = {
        overallGrade: 'C',
        overallScore: 75,
        overallStatus: 'fair',
        summary: {
          totalIssues: 5,
          criticalIssues: 2,
          strengths: [],
          weaknesses: [{ dimension: 'coverage', grade: 'F' }]
        },
        dimensions: {
          coverage: {
            grade: 'F',
            score: 50,
            issues: [{ message: 'Low coverage' }]
          },
          performance: {
            grade: 'A',
            score: 95,
            issues: []
          }
        }
      };

      const summary = generateExecutiveSummary(mockReport);

      expect(summary.topPriority).toBeDefined();
      expect(summary.topPriority.dimension).toBe('coverage');
      expect(summary.topPriority.grade).toBe('F');
    });
  });
});
