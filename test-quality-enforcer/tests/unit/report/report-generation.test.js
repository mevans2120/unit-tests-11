/**
 * Integration tests for Report Generation
 *
 * Tests complete report generation with realistic data
 */

const { generateReport, generateAndWriteReport } = require('../../../src/report/report-generator');
const { writeReport } = require('../../../src/report/report-writer');
const fs = require('fs').promises;
const path = require('path');

// Mock data matching output from quality orchestrator
const mockQualityReport = {
  timestamp: '2024-01-15T14:30:22.123Z',
  projectPath: '/test/project',
  overallGrade: 'B',
  overallScore: 85,
  overallStatus: 'good',
  dimensions: {
    coverage: {
      grade: 'B',
      status: 'good',
      score: 87,
      metrics: {
        lines: 87,
        branches: 82,
        functions: 91,
        statements: 86,
        lowCoverageFiles: [
          {
            file: 'src/error-handler.js',
            coverage: 65,
            reason: 'Missing error case tests'
          },
          {
            file: 'src/validators.js',
            coverage: 72,
            reason: 'Edge cases not tested'
          }
        ]
      },
      thresholds: {
        lines: 80,
        branches: 80,
        functions: 80,
        statements: 80
      },
      issues: [
        { message: 'Low coverage in error-handler.js', severity: 'medium' }
      ],
      recommendations: [
        'Add tests for error scenarios in error-handler.js',
        'Test boundary values in validators.js (min/max/zero/negative)'
      ]
    },
    independence: {
      grade: 'C',
      status: 'fair',
      score: 72,
      metrics: {},
      issues: [
        { message: '5 tests modify global state without proper cleanup', severity: 'high' },
        { message: 'auth.test.js tests have order dependencies', severity: 'high' },
        { message: 'Shared mock configuration in beforeAll instead of beforeEach', severity: 'medium' }
      ],
      recommendations: [
        'Move shared setup from beforeAll to beforeEach in auth.test.js',
        'Add afterEach cleanup for global state modifications',
        'Run tests with --random flag to verify independence'
      ]
    },
    assertion: {
      grade: 'A',
      status: 'excellent',
      score: 89,
      metrics: {
        specificAssertions: 89,
        genericAssertions: 11,
        weakAssertions: 3
      },
      issues: [
        { message: 'user.test.js::should create user - Uses toBeDefined() instead of checking specific properties', severity: 'low' },
        { message: 'api.test.js::should return data - Uses toBeTruthy() instead of toEqual(expectedData)', severity: 'low' }
      ],
      recommendations: [
        'Replace toBeDefined() with toMatchObject({ id: expect.any(Number), ... }) in user creation test',
        'Replace toBeTruthy() with specific data assertions'
      ]
    },
    edgeCase: {
      grade: 'C',
      status: 'fair',
      score: 75,
      metrics: {
        wellCoveredAreas: [
          'Input validation has comprehensive boundary tests',
          'Error handling covers most error types'
        ]
      },
      issues: [
        { message: 'formatDate - Missing tests for invalid date strings, null, undefined', severity: 'medium' },
        { message: 'calculateTotal - No tests for negative numbers, zero, very large numbers', severity: 'medium' },
        { message: 'parseJSON - Missing tests for malformed JSON, empty string', severity: 'medium' }
      ],
      recommendations: [
        {
          text: 'Add edge case tests for formatDate',
          codeExample: `test('formatDate should handle null', () => {
  expect(formatDate(null)).toBe('');
});`
        }
      ]
    },
    maintainability: {
      grade: 'B',
      status: 'good',
      score: 83,
      metrics: {
        averageTestLength: 28,
        testsOver50Lines: 3,
        duplicateCodePercentage: 12,
        strengths: [
          'Well-organized with clear describe blocks',
          'Descriptive test names following "should..." convention',
          'Good use of test helpers'
        ]
      },
      issues: [
        { message: '3 tests exceed 50 lines - consider breaking into smaller tests', severity: 'low' },
        { message: 'Some test data could be extracted to constants', severity: 'low' },
        { message: 'api.test.js has duplicate mock setup - extract to helper', severity: 'medium' }
      ],
      recommendations: [
        'Extract common mock setup in api.test.js to setupMockAPI() helper',
        'Break down long tests in integration.test.js into smaller, focused tests',
        'Move magic numbers to named constants (e.g., TIMEOUT_MS = 5000)'
      ]
    },
    performance: {
      grade: 'A',
      status: 'excellent',
      score: 95,
      metrics: {
        totalTime: 4200,
        avgTestTime: 17,
        slowestTest: 125,
        testCount: 247,
        slowTests: []
      },
      issues: [],
      recommendations: [
        'Consider parallelizing test files for even faster execution',
        'Some integration tests could use faster in-memory mocks instead of real database'
      ]
    }
  },
  summary: {
    totalIssues: 12,
    criticalIssues: 0,
    mediumIssues: 6,
    lowIssues: 6,
    totalRecommendations: 15,
    dimensionGrades: {
      coverage: 'B',
      independence: 'C',
      assertion: 'A',
      edgeCase: 'C',
      maintainability: 'B',
      performance: 'A'
    },
    strengths: [
      { dimension: 'assertion', grade: 'A', status: 'excellent' },
      { dimension: 'performance', grade: 'A', status: 'excellent' }
    ],
    weaknesses: [
      { dimension: 'independence', grade: 'C', status: 'fair' },
      { dimension: 'edgeCase', grade: 'C', status: 'fair' }
    ]
  }
};

const mockFixSummary = {
  fixedTests: [
    {
      testId: 'src/utils.test.js::should format date',
      fixDescription: 'Updated expected value from "2024-01-15" to "01/15/2024"',
      attempts: 1,
      strategy: 'assertion-fix'
    },
    {
      testId: 'src/api.test.js::should fetch user data',
      fixDescription: 'Added missing await keyword',
      attempts: 1,
      strategy: 'async-fix'
    },
    {
      testId: 'src/auth.test.js::should validate token',
      fixDescription: 'Fixed mock return value',
      attempts: 2,
      strategy: 'mock-fix'
    }
  ],
  problematicTests: [
    {
      testId: 'src/performance.test.js::should process within time limit',
      category: 'flaky',
      details: 'This test measures processing time and expects completion within 100ms. The test is timing-dependent and fails inconsistently based on system load.',
      evidence: [
        'Failed 3 consecutive fix attempts',
        'Passed 2/5 runs in flakiness detection',
        'Contains timing-dependent code: Date.now()',
        'Execution time varies: 85ms-145ms across runs'
      ],
      recommendation: 'Remove - timing tests are environment-dependent and don\'t test functional behavior',
      impactIfRemoved: 'No functional coverage lost. Performance can be monitored through benchmarks instead of tests.'
    }
  ],
  totalAttempts: 5
};

describe('Report Generation Integration', () => {
  const testReportDir = path.join(__dirname, '../../../../test-reports');

  beforeEach(async () => {
    // Clean up test report directory
    try {
      await fs.rm(testReportDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore if directory doesn't exist
    }
  });

  afterEach(async () => {
    // Clean up test report directory
    try {
      await fs.rm(testReportDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore errors
    }
  });

  describe('generateReport', () => {
    it('should generate complete report with all sections', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary, {
        projectName: 'my-awesome-project',
        totalTests: 247,
        passRate: 100
      });

      expect(result).toBeDefined();
      expect(result.content).toBeDefined();
      expect(result.metadata).toBeDefined();

      const { content } = result;

      // Check header
      expect(content).toContain('# Test Quality Report');
      expect(content).toContain('**Generated**:');
      expect(content).toContain('**Test Suite**: my-awesome-project');
      expect(content).toContain('**Total Tests**: 247');
      expect(content).toContain('**Pass Rate**: 100% ✓');

      // Check all sections present
      expect(content).toContain('## Executive Summary');
      expect(content).toContain('## Fix Summary');
      expect(content).toContain('## Tests Recommended for Removal');
      expect(content).toContain('## Quality Analysis');
      expect(content).toContain('## Action Items');
      expect(content).toContain('## Conclusion');

      // Check section separators
      expect(content).toMatch(/---/g);

      // Check grades are included
      expect(content).toContain('**Overall Grade**: ✓ B');
    });

    it('should include all 6 quality dimensions', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary, {
        projectName: 'test',
        totalTests: 247
      });

      expect(result.content).toContain('1. Code Coverage');
      expect(result.content).toContain('2. Test Independence/Isolation');
      expect(result.content).toContain('3. Assertion Quality');
      expect(result.content).toContain('4. Edge Case Coverage');
      expect(result.content).toContain('5. Test Maintainability');
      expect(result.content).toContain('6. Performance');
    });

    it('should include fixed tests list', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary);

      expect(result.content).toContain('src/utils.test.js::should format date');
      expect(result.content).toContain('src/api.test.js::should fetch user data');
      expect(result.content).toContain('src/auth.test.js::should validate token');
    });

    it('should include problematic tests with details', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary);

      expect(result.content).toContain('src/performance.test.js::should process within time limit');
      expect(result.content).toContain('**Reason Category**: Flaky Test');
      expect(result.content).toContain('Failed 3 consecutive fix attempts');
    });

    it('should include coverage table', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary);

      expect(result.content).toContain('| Lines');
      expect(result.content).toContain('| Branches');
      expect(result.content).toContain('| Functions');
      expect(result.content).toContain('| Statements');
    });
  });

  describe('generateAndWriteReport', () => {
    it('should generate and write report to file', async () => {
      const result = await generateAndWriteReport(
        mockQualityReport,
        mockFixSummary,
        {
          projectName: 'test-project',
          totalTests: 247,
          reportPath: testReportDir
        }
      );

      expect(result.filePath).toBeDefined();
      expect(result.content).toBeDefined();

      // Verify file was created
      const fileExists = await fs.access(result.filePath)
        .then(() => true)
        .catch(() => false);

      expect(fileExists).toBe(true);

      // Verify file content
      const fileContent = await fs.readFile(result.filePath, 'utf8');
      expect(fileContent).toBe(result.content);
      expect(fileContent).toContain('# Test Quality Report');
    });

    it('should create report directory if it does not exist', async () => {
      const customReportDir = path.join(__dirname, '../../../../custom-reports');

      try {
        const result = await generateAndWriteReport(
          mockQualityReport,
          mockFixSummary,
          {
            reportPath: customReportDir
          }
        );

        const fileExists = await fs.access(result.filePath)
          .then(() => true)
          .catch(() => false);

        expect(fileExists).toBe(true);
      } finally {
        // Clean up
        await fs.rm(customReportDir, { recursive: true, force: true }).catch(() => {});
      }
    });
  });

  describe('Report Content Validation', () => {
    it('should generate valid markdown', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary);

      // Check for valid markdown structure
      expect(result.content).toMatch(/^# /m); // Has h1 header
      expect(result.content).toMatch(/^## /m); // Has h2 headers
      expect(result.content).toMatch(/^\| /m); // Has tables
      expect(result.content).toMatch(/^- /m); // Has lists
    });

    it('should include all recommendations', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary);

      // Coverage recommendations
      expect(result.content).toContain('Add tests for error scenarios in error-handler.js');

      // Independence recommendations
      expect(result.content).toContain('Move shared setup from beforeAll to beforeEach');

      // Assertion recommendations
      expect(result.content).toContain('Replace toBeDefined() with toMatchObject');
    });

    it('should format action items by priority', async () => {
      const result = await generateReport(mockQualityReport, mockFixSummary);

      expect(result.content).toContain('### High Priority');
      expect(result.content).toContain('### Medium Priority');
      expect(result.content).toContain('### Low Priority');
    });
  });
});
