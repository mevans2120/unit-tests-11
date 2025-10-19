# Quality Evaluation System

This directory contains the complete implementation of the Test Quality Enforcer's quality evaluation system (Phase 4).

## Overview

The quality evaluation system analyzes test suites across **6 dimensions** and provides detailed assessment with:
- Letter grades (A-F) for each dimension
- Overall quality grade based on weighted average
- Specific issues identified
- Actionable recommendations
- Detailed metrics

## Architecture

```
quality/
├── quality-orchestrator.js       # Coordinates all evaluations
├── evaluators/                   # 6 quality dimension evaluators
│   ├── coverage-evaluator.js
│   ├── performance-evaluator.js
│   ├── assertion-evaluator.js
│   ├── edge-case-evaluator.js
│   ├── independence-evaluator.js
│   └── maintainability-evaluator.js
├── grading/                      # Grading system
│   ├── grader.js                # Grade calculation logic
│   └── thresholds.js            # Grading thresholds
└── coverage-integration/         # Coverage tool adapters
    ├── coverage-tool-detector.js
    ├── nyc-adapter.js
    ├── c8-adapter.js
    └── jest-coverage-adapter.js
```

## Usage

### Basic Usage

```javascript
const { evaluateQuality } = require('./quality-orchestrator');

const config = {
  coverageThresholds: { lines: 80, branches: 80, functions: 80, statements: 80 },
  performanceThresholds: { maxSuiteTime: 30000, maxTestTime: 1000, avgTestTime: 250 }
};

const report = await evaluateQuality('/path/to/project', config, testResults);

console.log(`Overall Grade: ${report.overallGrade}`);
console.log(`Overall Score: ${report.overallScore}/100`);
```

### Get Action Items

```javascript
const { getPrioritizedActionItems } = require('./quality-orchestrator');

const actionItems = getPrioritizedActionItems(report);

console.log('High Priority Issues:', actionItems.high.length);
console.log('Medium Priority Issues:', actionItems.medium.length);
console.log('Low Priority Issues:', actionItems.low.length);
```

### Generate Executive Summary

```javascript
const { generateExecutiveSummary } = require('./quality-orchestrator');

const summary = generateExecutiveSummary(report);

console.log('Test Suite Health:', summary.testSuiteHealth);
console.log('Top Priority:', summary.topPriority);
```

## Quality Dimensions

### 1. Code Coverage

**Evaluator**: `coverage-evaluator.js`

Analyzes code coverage metrics from Jest, NYC, c8, or Vitest.

**Metrics**:
- Line coverage percentage
- Branch coverage percentage
- Function coverage percentage
- Statement coverage percentage

**Grading Thresholds**:
- A (Excellent): >90% all metrics
- B (Good): 80-90% all metrics
- C (Fair): 70-80% all metrics
- D/F (Needs Improvement): <70% any metric

**Example Output**:
```javascript
{
  dimension: 'coverage',
  grade: 'B',
  status: 'good',
  metrics: {
    lines: 85,
    branches: 82,
    functions: 88,
    statements: 85
  },
  issues: [
    {
      severity: 'medium',
      message: 'Branch coverage (82%) below threshold (85%)',
      description: '3% gap to meet threshold'
    }
  ],
  recommendations: [
    'Add tests for conditional logic (if/else, switch, ternary) to improve branch coverage',
    'Review uncovered lines and add tests for untested code paths'
  ]
}
```

### 2. Performance

**Evaluator**: `performance-evaluator.js`

Analyzes test execution performance.

**Metrics**:
- Total suite execution time
- Average test time
- Slow test count
- P95 test time

**Grading Thresholds**:
- A (Excellent): <5s total, <100ms avg per test
- B (Good): 5-15s total, <250ms avg
- C (Fair): 15-30s total, <500ms avg
- D/F (Needs Improvement): >30s total or >500ms avg

**Example Output**:
```javascript
{
  dimension: 'performance',
  grade: 'A',
  status: 'excellent',
  metrics: {
    totalTime: 3500,
    avgTestTime: 75,
    slowTestCount: 0,
    testCount: 47
  },
  recommendations: [
    'Excellent performance! Tests are fast and efficient.'
  ]
}
```

### 3. Assertion Quality

**Evaluator**: `assertion-evaluator.js`

Analyzes assertion quality and specificity.

**Metrics**:
- Percentage of specific assertions (toBe, toEqual) vs weak (toBeTruthy)
- Count of weak assertions
- Average assertions per test
- Tests without assertions

**Grading Thresholds**:
- A (Excellent): >90% specific assertions
- B (Good): 75-90% specific
- C (Fair): 60-75% specific
- D/F (Needs Improvement): <60% specific

**Example Output**:
```javascript
{
  dimension: 'assertion',
  grade: 'B',
  status: 'good',
  metrics: {
    specificPercentage: 82,
    weakAssertionCount: 8,
    avgAssertionsPerTest: 2.3,
    totalAssertions: 108
  },
  issues: [
    {
      severity: 'medium',
      message: '8 weak assertions detected',
      description: 'Replace weak assertions with more specific ones'
    }
  ],
  recommendations: [
    'Replace weak assertions (toBeTruthy, toBeFalsy) with specific assertions (toEqual, toBe)',
    'Example: Replace expect(result).toBeTruthy() with expect(result).toEqual(expectedValue)'
  ]
}
```

### 4. Edge Case Coverage

**Evaluator**: `edge-case-evaluator.js`

Analyzes coverage of edge cases and boundary conditions.

**Metrics**:
- Percentage of tests covering edge cases
- Boundary test count (zero, empty, min/max)
- Error handling test count
- Null/undefined test count

**Grading Thresholds**:
- A (Excellent): >90% edge case coverage
- B (Good): 75-90% coverage
- C (Fair): 60-75% coverage
- D/F (Needs Improvement): <60% coverage

**Example Output**:
```javascript
{
  dimension: 'edge-case',
  grade: 'C',
  status: 'fair',
  metrics: {
    coveragePercentage: 65,
    boundaryTestCount: 5,
    errorTestCount: 3,
    nullTestCount: 2
  },
  issues: [
    {
      severity: 'medium',
      message: '65% edge case coverage (below 75% threshold)',
      description: 'Consider adding more edge case tests'
    }
  ],
  recommendations: [
    'Add boundary value tests: empty arrays/strings, zero, negative numbers',
    'Add null/undefined tests: missing parameters, null values'
  ]
}
```

### 5. Test Independence

**Evaluator**: `independence-evaluator.js`

Analyzes test isolation and independence.

**Metrics**:
- Order dependency count
- Shared state issue count
- Random order pass rate
- Setup/teardown usage ratio

**Grading Thresholds**:
- A (Excellent): 0 dependencies, 100% random pass rate
- B (Good): ≤1 dependency, ≥95% random pass rate
- C (Fair): ≤3 dependencies, ≥85% random pass rate
- D/F (Needs Improvement): >3 dependencies or <85% pass rate

**Example Output**:
```javascript
{
  dimension: 'independence',
  grade: 'A',
  status: 'excellent',
  metrics: {
    orderDependencies: 0,
    sharedStateIssues: 0,
    randomOrderPassRate: 100,
    setupTeardownRatio: 0.85
  },
  recommendations: [
    'Excellent test independence! Tests are properly isolated and can run in any order.'
  ]
}
```

### 6. Maintainability

**Evaluator**: `maintainability-evaluator.js`

Analyzes test code maintainability.

**Metrics**:
- Average cyclomatic complexity
- Code duplication percentage
- Good naming percentage
- Average test length

**Grading Thresholds**:
- A (Excellent): <5 complexity, <5% duplication, >95% good naming
- B (Good): <10 complexity, <10% duplication, >85% good naming
- C (Fair): <15 complexity, <20% duplication, >70% good naming
- D/F (Needs Improvement): >15 complexity or >20% duplication

**Example Output**:
```javascript
{
  dimension: 'maintainability',
  grade: 'B',
  status: 'good',
  metrics: {
    avgComplexity: 8,
    duplicationPercentage: 7,
    goodNamingPercentage: 88,
    avgTestLength: 52
  },
  issues: [
    {
      severity: 'medium',
      message: '7% code duplication detected',
      description: 'Consider extracting common test setup to helper functions'
    }
  ],
  recommendations: [
    'Extract duplicated test code into helper functions',
    'Use test.each() or parameterized tests for similar test cases'
  ]
}
```

## Overall Grade Calculation

The overall grade is calculated as a **weighted average** of all dimension grades:

```javascript
const DIMENSION_WEIGHTS = {
  coverage: 0.25,        // 25% weight
  independence: 0.15,    // 15% weight
  assertion: 0.15,       // 15% weight
  edgeCase: 0.15,        // 15% weight
  maintainability: 0.15, // 15% weight
  performance: 0.15      // 15% weight
};
```

Grades are converted to numeric scores:
- A = 95
- B = 85
- C = 75
- D = 65
- F = 50

Then weighted average is calculated and converted back to letter grade.

## Coverage Tool Integration

The system automatically detects and integrates with multiple coverage tools:

### Supported Tools

1. **Jest** (priority 1)
2. **Vitest** (priority 2)
3. **c8** (priority 3)
4. **NYC** (priority 4)

### Detection Strategy

The detector checks in order:
1. `package.json` dependencies
2. Configuration files (`.nycrc`, `jest.config.js`, etc.)
3. Coverage output directories

### Standardized Format

All coverage adapters convert tool-specific formats to a standardized format:

```javascript
{
  total: {
    lines: { total, covered, percentage },
    statements: { total, covered, percentage },
    functions: { total, covered, percentage },
    branches: { total, covered, percentage }
  },
  files: {
    '/path/to/file': { lines, statements, functions, branches }
  }
}
```

## Error Handling

All evaluators implement graceful error handling:

1. **Individual Evaluator Failure**: Returns F grade with error details
2. **Missing Data**: Returns appropriate grade with "not available" issues
3. **Tool Not Found**: Provides recommendations for setup
4. **Parse Errors**: Logs debug info and returns safe default

Example error response:
```javascript
{
  dimension: 'coverage',
  grade: 'F',
  status: 'needs-improvement',
  error: 'Coverage data not found',
  issues: [
    {
      severity: 'high',
      message: 'Coverage data not found',
      description: 'Run tests with coverage enabled'
    }
  ],
  recommendations: [
    'Run tests with coverage: npm test -- --coverage'
  ]
}
```

## Extending the System

### Adding a New Evaluator

1. Create evaluator file in `evaluators/`
2. Implement standard interface:
```javascript
async function evaluateDimension(projectPath, config) {
  return {
    dimension: 'dimension-name',
    grade: 'A-F',
    status: 'excellent|good|fair|needs-improvement',
    metrics: {},
    issues: [],
    recommendations: [],
    score: 0-100
  };
}
```

3. Add grading function to `grading/grader.js`
4. Update `grading/thresholds.js` with dimension thresholds
5. Import and call in `quality-orchestrator.js`
6. Update `DIMENSION_WEIGHTS` if needed

### Adding a New Coverage Tool

1. Create adapter file in `coverage-integration/`
2. Implement standard interface:
```javascript
async function parseCoverage(projectPath) {
  return {
    total: { lines, statements, functions, branches },
    files: {}
  };
}
```

3. Add detection logic to `coverage-tool-detector.js`
4. Update `COVERAGE_TOOLS` enum
5. Add priority in detection function

## Testing

All components have comprehensive unit tests in `tests/unit/quality/`:

```bash
# Run all quality tests
npm test -- tests/unit/quality/

# Run specific test suite
npm test -- tests/unit/quality/grading/grader.test.js
npm test -- tests/unit/quality/evaluators/
```

Test coverage targets:
- Grading system: 100%
- Evaluators: >90%
- Coverage integration: >85%
- Orchestrator: >90%

## Performance Considerations

The orchestrator runs all evaluators in **parallel** using `Promise.all()`:

```javascript
const [coverage, performance, assertion, edgeCase, independence, maintainability] =
  await Promise.all([
    evaluateCoverage(projectPath, config),
    evaluatePerformance(testResults, config),
    // ... other evaluators
  ]);
```

This provides:
- **6x faster** than sequential execution
- Graceful handling of individual failures
- Minimal impact on test suite execution

## Troubleshooting

### Coverage Not Detected

**Problem**: Coverage evaluator returns F with "No coverage tools detected"

**Solutions**:
1. Install coverage tool: `npm install --save-dev jest` or `nyc` or `c8`
2. Add configuration file (`.nycrc`, `jest.config.js`)
3. Run tests with coverage: `npm test -- --coverage`

### Performance Grade is F

**Problem**: Tests are too slow

**Solutions**:
1. Check `slowTests` array in performance result
2. Mock expensive operations (DB, network, file I/O)
3. Use `beforeAll` instead of `beforeEach` for setup
4. Consider moving integration tests to separate suite

### Low Assertion Quality

**Problem**: Too many weak assertions

**Solutions**:
1. Replace `toBeTruthy()` with `toEqual(expectedValue)`
2. Replace `toBeDefined()` with specific value checks
3. Add multiple assertions per test for thorough validation

### Test Independence Issues

**Problem**: Tests fail in random order

**Solutions**:
1. Move module-level variables to `beforeEach()`
2. Add `afterEach()` cleanup for global state
3. Use mocks instead of real file system/database
4. Ensure each test has complete setup

## Future Enhancements

Planned improvements:
1. **Historical Tracking**: Track quality metrics over time
2. **Trend Analysis**: Identify improving/declining dimensions
3. **Custom Thresholds**: Per-project threshold configuration
4. **AI Recommendations**: ML-powered improvement suggestions
5. **Visual Reports**: HTML/PDF report generation
6. **CI/CD Integration**: GitHub Actions, GitLab CI support
7. **Multi-language**: Python, TypeScript, Go support

## License

MIT
