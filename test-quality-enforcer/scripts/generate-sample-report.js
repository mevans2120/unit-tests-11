/**
 * Script to generate a sample quality report for inspection
 */

const { generateAndWriteReport } = require('../src/report/report-generator');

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
        'Add edge case tests for formatDate',
        'Add edge case tests for calculateTotal',
        'Add edge case tests for parseJSON'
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

async function main() {
  try {
    console.log('Generating sample quality report...');

    const result = await generateAndWriteReport(
      mockQualityReport,
      mockFixSummary,
      {
        projectName: 'my-awesome-project',
        totalTests: 247,
        passRate: 100,
        reportPath: './sample-reports'
      }
    );

    console.log('\n✓ Report generated successfully!');
    console.log(`  File: ${result.filePath}`);
    console.log(`  Size: ${(result.content.length / 1024).toFixed(1)} KB`);
    console.log(`  Grade: ${result.metadata.overallGrade}`);
    console.log('\nYou can view the report at:');
    console.log(`  ${result.filePath}\n`);
  } catch (error) {
    console.error('Failed to generate report:', error.message);
    process.exit(1);
  }
}

main();
