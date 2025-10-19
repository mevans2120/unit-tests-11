# Test Quality Enforcer - Implementation Plan

**Version**: 1.0.0
**Created**: 2025-10-18
**Status**: Ready for Implementation

---

## Executive Summary

This document provides a comprehensive, step-by-step implementation plan for the Test Quality Enforcer plugin - a Claude Code plugin that ensures JavaScript test suites achieve 100% passing rates through automated fixing and quality analysis.

The plugin operates as a post-tool-use hook that intercepts test executions, intelligently fixes failing tests (max 3 attempts), identifies problematic tests for removal, and generates detailed quality assessment reports across 6 dimensions: Code Coverage, Test Independence, Assertion Quality, Edge Case Coverage, Maintainability, and Performance.

**Implementation Complexity**: High
**Estimated Timeline**: 4-6 weeks
**Key Technologies**: Node.js, Jest/Vitest/Mocha parsers, AST analysis, Coverage tools integration

**Core Components**:
1. Hook Integration System
2. Test Execution Detector & Parser
3. Fix Attempt Engine with 3-tier strategy
4. Quality Analysis System (6 dimensions)
5. Report Generator
6. State Management & Persistence
7. Configuration Manager

---

## Table of Contents

1. [File Structure & Organization](#file-structure--organization)
2. [Key Components & Responsibilities](#key-components--responsibilities)
3. [Data Structures & State Management](#data-structures--state-management)
4. [Integration Points](#integration-points)
5. [Phase-by-Phase Implementation](#phase-by-phase-implementation)
6. [Technical Challenges & Solutions](#technical-challenges--solutions)
7. [Testing Strategy](#testing-strategy)
8. [Dependencies & Prerequisites](#dependencies--prerequisites)
9. [Error Handling Strategy](#error-handling-strategy)
10. [Success Criteria & Metrics](#success-criteria--metrics)

---

## File Structure & Organization

```
test-quality-enforcer/
├── package.json                          # Plugin metadata and dependencies
├── README.md                             # User documentation
├── CONTRIBUTING.md                       # Development guidelines
│
├── src/
│   ├── index.js                          # Main plugin entry point & hook registration
│   │
│   ├── core/
│   │   ├── hook-handler.js               # Post-tool-use hook implementation
│   │   ├── config-manager.js             # Configuration loading & validation
│   │   ├── state-manager.js              # State persistence & retrieval
│   │   └── plugin-orchestrator.js        # Main workflow coordination
│   │
│   ├── detection/
│   │   ├── test-detector.js              # Detects test execution commands
│   │   ├── framework-detector.js         # Identifies test framework (Jest/Vitest/Mocha)
│   │   └── command-patterns.js           # Test command regex patterns
│   │
│   ├── parsers/
│   │   ├── output-parser-factory.js      # Factory for framework-specific parsers
│   │   ├── jest-parser.js                # Jest output parser
│   │   ├── vitest-parser.js              # Vitest output parser
│   │   ├── mocha-parser.js               # Mocha output parser
│   │   ├── generic-parser.js             # Fallback parser
│   │   └── parser-utils.js               # Common parsing utilities
│   │
│   ├── fixer/
│   │   ├── fix-orchestrator.js           # Coordinates fix attempts (3-tier)
│   │   ├── attempt-1-direct-fix.js       # Attempt 1: Direct fixes
│   │   ├── attempt-2-deep-analysis.js    # Attempt 2: Deep analysis + categorized fix
│   │   ├── attempt-3-last-resort.js      # Attempt 3: Final attempt or flag
│   │   ├── test-analyzer.js              # Analyzes test code & source code
│   │   ├── fix-strategies/
│   │   │   ├── assertion-fixer.js        # Fix assertion mismatches
│   │   │   ├── async-fixer.js            # Fix timing/async issues
│   │   │   ├── mock-fixer.js             # Fix mock configurations
│   │   │   ├── snapshot-fixer.js         # Update snapshots
│   │   │   └── syntax-fixer.js           # Fix syntax errors
│   │   ├── categorizers/
│   │   │   ├── flaky-test-detector.js    # Detect flaky tests
│   │   │   ├── implementation-detector.js # Detect implementation detail tests
│   │   │   ├── duplicate-detector.js     # Detect duplicate coverage
│   │   │   └── problematic-classifier.js # Classify problematic tests
│   │   └── test-runner.js                # Execute tests after fixes
│   │
│   ├── quality/
│   │   ├── quality-orchestrator.js       # Coordinates all quality checks
│   │   ├── evaluators/
│   │   │   ├── coverage-evaluator.js     # Code coverage analysis
│   │   │   ├── independence-evaluator.js # Test isolation analysis
│   │   │   ├── assertion-evaluator.js    # Assertion quality analysis
│   │   │   ├── edge-case-evaluator.js    # Edge case coverage analysis
│   │   │   ├── maintainability-evaluator.js # Maintainability analysis
│   │   │   └── performance-evaluator.js  # Performance analysis
│   │   ├── grading/
│   │   │   ├── grader.js                 # Convert metrics to A-F grades
│   │   │   └── thresholds.js             # Grading thresholds
│   │   └── coverage-integration/
│   │       ├── coverage-tool-detector.js # Detect NYC/c8/built-in
│   │       ├── nyc-adapter.js            # NYC coverage adapter
│   │       ├── c8-adapter.js             # c8 coverage adapter
│   │       └── jest-coverage-adapter.js  # Jest coverage adapter
│   │
│   ├── report/
│   │   ├── report-generator.js           # Main report generation
│   │   ├── sections/
│   │   │   ├── executive-summary.js      # Executive summary section
│   │   │   ├── fix-summary.js            # Fix summary section
│   │   │   ├── removal-recommendations.js # Tests for removal section
│   │   │   ├── quality-analysis.js       # Quality analysis sections
│   │   │   ├── action-items.js           # Action items section
│   │   │   └── conclusion.js             # Conclusion section
│   │   ├── formatters/
│   │   │   ├── markdown-formatter.js     # Markdown formatting utilities
│   │   │   └── table-formatter.js        # Table generation
│   │   └── report-writer.js              # File writing with timestamp
│   │
│   ├── analysis/
│   │   ├── ast-analyzer.js               # Abstract Syntax Tree analysis
│   │   ├── test-file-reader.js           # Read and parse test files
│   │   ├── source-code-reader.js         # Read related source code
│   │   ├── assertion-analyzer.js         # Analyze assertion patterns
│   │   └── dependency-analyzer.js        # Analyze test dependencies
│   │
│   └── utils/
│       ├── logger.js                     # Logging utilities
│       ├── file-utils.js                 # File system operations
│       ├── error-handler.js              # Error handling utilities
│       ├── test-identifier.js            # Generate test identifiers
│       ├── timestamp-utils.js            # Timestamp generation
│       └── validation.js                 # Input validation
│
├── config/
│   ├── default-config.json               # Default configuration
│   └── schema.json                       # Configuration JSON schema
│
├── tests/
│   ├── unit/
│   │   ├── detection/                    # Detection module tests
│   │   ├── parsers/                      # Parser tests
│   │   ├── fixer/                        # Fixer tests
│   │   ├── quality/                      # Quality evaluator tests
│   │   └── report/                       # Report generator tests
│   ├── integration/
│   │   ├── end-to-end-workflow.test.js   # Full workflow tests
│   │   ├── jest-integration.test.js      # Jest integration
│   │   ├── vitest-integration.test.js    # Vitest integration
│   │   └── mocha-integration.test.js     # Mocha integration
│   └── fixtures/
│       ├── sample-test-outputs/          # Sample test framework outputs
│       ├── sample-test-files/            # Sample test files
│       └── sample-coverage-reports/      # Sample coverage data
│
└── docs/
    ├── architecture.md                   # Architecture documentation
    ├── api.md                            # API documentation
    ├── configuration.md                  # Configuration guide
    └── troubleshooting.md                # Troubleshooting guide
```

---

## Key Components & Responsibilities

### 1. Hook Handler (`src/core/hook-handler.js`)

**Purpose**: Main entry point for post-tool-use hook

**Responsibilities**:
- Register with Claude Code hook system
- Receive tool execution results
- Delegate to test detector
- Handle plugin lifecycle

**Key Functions**:
```javascript
registerHook(claudeCodeAPI)
handlePostToolUse(toolName, toolInput, toolOutput)
shouldProcess(toolName, toolOutput)
cleanup()
```

**Dependencies**: config-manager, plugin-orchestrator, logger

---

### 2. Test Detector (`src/detection/test-detector.js`)

**Purpose**: Detect when test commands are executed

**Responsibilities**:
- Pattern match against test commands
- Extract command details
- Identify test framework
- Filter excluded patterns

**Key Functions**:
```javascript
isTestCommand(command)
detectFramework(command, projectPath)
getTestFilePatterns()
shouldExclude(command, excludePatterns)
```

**Pattern Examples**:
```javascript
const TEST_COMMAND_PATTERNS = [
  /npm\s+(run\s+)?test/,
  /yarn\s+test/,
  /pnpm\s+test/,
  /npx\s+jest/,
  /npx\s+vitest/,
  /node\s+--test/,
  /\*\.(test|spec)\.(js|ts)/
];
```

---

### 3. Output Parser Factory (`src/parsers/output-parser-factory.js`)

**Purpose**: Create appropriate parser based on detected framework

**Responsibilities**:
- Factory pattern for parser selection
- Return framework-specific parser
- Fallback to generic parser

**Key Functions**:
```javascript
getParser(framework)
detectFrameworkFromOutput(output)
```

**Parser Interface**:
```javascript
class TestOutputParser {
  parse(output) {
    return {
      totalTests: number,
      passedTests: number,
      failedTests: array of {
        filePath: string,
        testName: string,
        errorMessage: string,
        stackTrace: string,
        expected: any,
        actual: any
      },
      duration: number,
      framework: string
    };
  }
}
```

---

### 4. Jest Parser (`src/parsers/jest-parser.js`)

**Purpose**: Parse Jest test output

**Responsibilities**:
- Parse Jest CLI output format
- Extract failure details
- Handle Jest-specific error messages
- Parse snapshot failures

**Key Patterns to Parse**:
```
FAIL  src/utils.test.js
  ● Utils › should handle null input

    expect(received).toBe(expected)

    Expected: "default"
    Received: null

      12 |   test('should handle null input', () => {
      13 |     const result = processInput(null);
    > 14 |     expect(result).toBe('default');
         |                    ^
      15 |   });
```

**Key Functions**:
```javascript
parseTestResults(output)
extractFailureDetails(failureBlock)
parseStackTrace(stackTrace)
parseExpectedVsActual(errorMessage)
```

---

### 5. Fix Orchestrator (`src/fixer/fix-orchestrator.js`)

**Purpose**: Manage 3-tier fix attempt workflow

**Responsibilities**:
- Track attempts per test
- Execute fix strategies in order
- Re-run tests after each fix
- Update test status
- Determine when to flag as problematic

**Key Functions**:
```javascript
async fixAllFailingTests(failures, state)
async fixSingleTest(failure, attemptNumber, state)
async runFixAttempt(failure, attempt, state)
shouldContinueAttempts(testId, state)
updateTestStatus(testId, status, fixDescription, state)
```

**Workflow**:
```javascript
for (failure in failures) {
  for (attempt = 1; attempt <= 3; attempt++) {
    fix = await attemptFix(failure, attempt);
    result = await runTest(failure.testId);

    if (result.passed) {
      markFixed(failure.testId, fix);
      break;
    }

    if (attempt === 3) {
      markProblematic(failure.testId);
    }
  }
}
```

---

### 6. Attempt 1: Direct Fix (`src/fixer/attempt-1-direct-fix.js`)

**Purpose**: First-pass quick fixes for common issues

**Responsibilities**:
- Analyze error message
- Apply most likely fix
- Handle common failure patterns

**Fix Strategies**:
1. **Assertion mismatches**: Update expected value
2. **Missing awaits**: Add await keywords
3. **Mock issues**: Fix mock return values
4. **Snapshot mismatches**: Update snapshots (with caution)
5. **Syntax errors**: Fix obvious syntax issues

**Key Functions**:
```javascript
async attemptDirectFix(failure)
async fixAssertion(failure)
async fixAsyncTiming(failure)
async fixMock(failure)
async fixSnapshot(failure)
detectFixType(failure)
```

**Example Fix Logic**:
```javascript
async fixAssertion(failure) {
  const { expected, actual, testFile, testName } = failure;

  // Read test file
  const testCode = await readFile(testFile);

  // Find assertion line
  const assertionLine = findAssertion(testCode, testName, expected);

  // Replace expected value with actual value
  const fixedCode = replaceExpectedValue(testCode, assertionLine, actual);

  // Write fixed code
  await writeFile(testFile, fixedCode);

  return { type: 'assertion', description: `Updated expected value from ${expected} to ${actual}` };
}
```

---

### 7. Attempt 2: Deep Analysis (`src/fixer/attempt-2-deep-analysis.js`)

**Purpose**: Analyze test purpose and categorize issues

**Responsibilities**:
- Analyze test's intent
- Compare with source code
- Categorize failure type
- Apply categorized fix strategy

**Analysis Categories**:
1. **Fixable**: Implementation bug, outdated assertion, mock configuration
2. **Flaky**: Timing issues, randomness, external dependencies
3. **Implementation Details**: Tests internal implementation vs behavior
4. **Duplicate Coverage**: Multiple tests covering same behavior

**Key Functions**:
```javascript
async performDeepAnalysis(failure)
async analyzeTestPurpose(testCode, testName)
async compareWithSourceCode(testFile, sourceFile)
categorizeIssue(failure, analysis)
async applyTargetedFix(failure, category)
detectFlakiness(failure, history)
detectImplementationDetails(testCode)
```

**Categorization Logic**:
```javascript
categorizeIssue(failure, analysis) {
  if (hasTimingKeywords(testCode) && hasAsyncIssues(error)) {
    return { category: 'flaky', reason: 'timing-dependent' };
  }

  if (testsPrivateMethods(testCode, sourceCode)) {
    return { category: 'implementation-details', reason: 'tests-private-methods' };
  }

  if (hasDuplicateCoverage(testCode, otherTests)) {
    return { category: 'duplicate', reason: 'redundant-coverage' };
  }

  return { category: 'fixable', reason: 'standard-bug' };
}
```

---

### 8. Attempt 3: Last Resort (`src/fixer/attempt-3-last-resort.js`)

**Purpose**: Final fix attempt or flag for removal

**Responsibilities**:
- Make aggressive fix attempts
- Flag clearly problematic tests
- Document removal justification
- Generate detailed evidence

**Key Functions**:
```javascript
async attemptLastResort(failure, previousAttempts)
async makeFinalFix(failure)
flagAsProblematic(failure, evidence)
generateRemovalJustification(failure, history)
```

**Removal Justification Structure**:
```javascript
{
  testId: "file.test.js::test name",
  category: "flaky" | "duplicate" | "implementation-details" | "overly-specific",
  evidence: [
    "Failed 3 consecutive fix attempts",
    "Tests internal implementation details",
    "Coverage already provided by test-name-2"
  ],
  recommendation: "Remove - redundant coverage",
  impactIfRemoved: "No loss of behavior coverage"
}
```

---

### 9. Quality Orchestrator (`src/quality/quality-orchestrator.js`)

**Purpose**: Coordinate all 6 quality evaluations

**Responsibilities**:
- Run all evaluators in parallel
- Aggregate results
- Calculate overall grade
- Provide unified quality report

**Key Functions**:
```javascript
async evaluateQuality(projectPath, config)
async runAllEvaluators(projectPath)
calculateOverallGrade(evaluationResults)
generateQualityData(results)
```

**Evaluation Flow**:
```javascript
async evaluateQuality(projectPath, config) {
  const results = await Promise.all([
    coverageEvaluator.evaluate(projectPath, config),
    independenceEvaluator.evaluate(projectPath, config),
    assertionEvaluator.evaluate(projectPath, config),
    edgeCaseEvaluator.evaluate(projectPath, config),
    maintainabilityEvaluator.evaluate(projectPath, config),
    performanceEvaluator.evaluate(projectPath, config)
  ]);

  const overallGrade = calculateOverallGrade(results);

  return { results, overallGrade };
}
```

---

### 10. Coverage Evaluator (`src/quality/evaluators/coverage-evaluator.js`)

**Purpose**: Analyze code coverage metrics

**Responsibilities**:
- Detect coverage tool
- Parse coverage reports
- Identify low coverage files
- Generate recommendations

**Key Functions**:
```javascript
async evaluate(projectPath, config)
async detectCoverageTool(projectPath)
async parseCoverageReport(coveragePath)
identifyLowCoverageFiles(coverageData, threshold)
generateRecommendations(coverageData)
calculateGrade(metrics, thresholds)
```

**Coverage Data Structure**:
```javascript
{
  lines: { total: 1000, covered: 850, percentage: 85 },
  branches: { total: 200, covered: 160, percentage: 80 },
  functions: { total: 150, covered: 135, percentage: 90 },
  statements: { total: 1200, covered: 1020, percentage: 85 },
  lowCoverageFiles: [
    { file: 'src/utils.js', coverage: 65, reason: 'Missing error case tests' }
  ],
  grade: 'B'
}
```

---

### 11. Independence Evaluator (`src/quality/evaluators/independence-evaluator.js`)

**Purpose**: Evaluate test isolation and independence

**Responsibilities**:
- Detect shared mutable state
- Check test order dependencies
- Analyze setup/teardown
- Run tests in random order

**Key Functions**:
```javascript
async evaluate(projectPath, config)
async checkTestOrderDependencies(projectPath)
analyzeSharedState(testFiles)
checkSetupTeardown(testCode)
detectGlobalVariableUsage(testCode)
async runTestsRandomOrder(projectPath, iterations)
```

**Detection Techniques**:
```javascript
// Check for global variable mutations
analyzeSharedState(testFiles) {
  const issues = [];

  for (const file of testFiles) {
    const ast = parseAST(file);

    // Detect global assignments
    const globalAssignments = findGlobalAssignments(ast);

    // Detect shared objects
    const sharedObjects = findSharedObjectMutations(ast);

    // Check beforeAll vs beforeEach usage
    const setupIssues = analyzeSetupPattern(ast);

    if (globalAssignments.length > 0 || sharedObjects.length > 0) {
      issues.push({ file, type: 'shared-state', details: ... });
    }
  }

  return issues;
}
```

---

### 12. Assertion Evaluator (`src/quality/evaluators/assertion-evaluator.js`)

**Purpose**: Analyze assertion quality and specificity

**Responsibilities**:
- Categorize assertions (specific vs generic)
- Identify weak assertions
- Check for missing assertions
- Analyze error testing

**Key Functions**:
```javascript
async evaluate(projectPath, config)
categorizeAssertions(testFiles)
identifyWeakAssertions(testCode)
checkForMissingAssertions(testCode)
analyzeErrorTesting(testCode)
```

**Assertion Categories**:
```javascript
const ASSERTION_QUALITY = {
  specific: ['toBe', 'toEqual', 'toStrictEqual', 'toBeInstanceOf', 'toHaveLength'],
  moderate: ['toMatch', 'toContain', 'toHaveProperty'],
  weak: ['toBeTruthy', 'toBeFalsy', 'toBeDefined', 'not.toBeNull'],
  veryWeak: ['expect(fn).not.toThrow()'] // without checking behavior
};

categorizeAssertions(testCode) {
  const assertions = extractAssertions(testCode);

  return {
    specific: assertions.filter(a => ASSERTION_QUALITY.specific.includes(a.type)),
    moderate: assertions.filter(a => ASSERTION_QUALITY.moderate.includes(a.type)),
    weak: assertions.filter(a => ASSERTION_QUALITY.weak.includes(a.type)),
    total: assertions.length,
    specificPercentage: (specific.length / total) * 100
  };
}
```

---

### 13. Edge Case Evaluator (`src/quality/evaluators/edge-case-evaluator.js`)

**Purpose**: Assess edge case and boundary testing coverage

**Responsibilities**:
- Detect boundary value tests
- Check null/undefined handling
- Analyze error condition tests
- Identify missing edge cases

**Key Functions**:
```javascript
async evaluate(projectPath, config)
detectBoundaryTests(testCode)
checkNullHandling(testCode)
analyzeErrorConditions(testCode)
identifyMissingEdgeCases(sourceCode, testCode)
```

**Edge Case Detection**:
```javascript
const EDGE_CASE_INDICATORS = {
  boundary: ['zero', 'min', 'max', 'empty', 'negative', 'large'],
  nullHandling: ['null', 'undefined', 'missing'],
  errors: ['throw', 'error', 'invalid', 'reject'],
  concurrent: ['race', 'concurrent', 'parallel']
};

detectBoundaryTests(testCode) {
  const tests = extractTests(testCode);
  const edgeCaseTests = [];

  for (const test of tests) {
    const testName = test.name.toLowerCase();

    for (const [category, keywords] of Object.entries(EDGE_CASE_INDICATORS)) {
      if (keywords.some(kw => testName.includes(kw))) {
        edgeCaseTests.push({ test: test.name, category });
      }
    }
  }

  return edgeCaseTests;
}
```

---

### 14. Maintainability Evaluator (`src/quality/evaluators/maintainability-evaluator.js`)

**Purpose**: Assess test maintainability and organization

**Responsibilities**:
- Analyze test structure
- Check naming conventions
- Detect code duplication
- Measure test complexity

**Key Functions**:
```javascript
async evaluate(projectPath, config)
analyzeTestStructure(testFiles)
checkNamingConventions(tests)
detectCodeDuplication(testCode)
measureTestComplexity(testCode)
checkTestLength(tests)
```

**Metrics**:
```javascript
{
  averageTestLength: 35, // lines
  testsOver50Lines: 5,
  testFilesWithoutDescribe: 2,
  duplicateCodePercentage: 15,
  testsWithPoorNaming: 3,
  testComplexity: {
    average: 5,
    high: [] // tests with cyclomatic complexity > 10
  },
  helperUsage: 'good' | 'fair' | 'poor'
}
```

---

### 15. Performance Evaluator (`src/quality/evaluators/performance-evaluator.js`)

**Purpose**: Analyze test suite performance

**Responsibilities**:
- Measure total suite time
- Identify slow tests
- Detect optimization opportunities
- Check parallelization

**Key Functions**:
```javascript
async evaluate(projectPath, config)
async measureTestSuiteTime(projectPath)
identifySlowTests(testResults, threshold)
detectOptimizationOpportunities(testCode)
checkParallelization(testResults)
```

**Performance Analysis**:
```javascript
async measureTestSuiteTime(projectPath) {
  const start = Date.now();
  const results = await runTests(projectPath, { timing: true });
  const totalTime = Date.now() - start;

  const slowTests = results.filter(t => t.duration > 1000);
  const averageTime = results.reduce((sum, t) => sum + t.duration, 0) / results.length;

  return {
    totalTime,
    averageTime,
    slowTests: slowTests.map(t => ({
      name: t.name,
      duration: t.duration,
      file: t.file
    })),
    grade: calculatePerformanceGrade(totalTime, averageTime)
  };
}
```

---

### 16. Report Generator (`src/report/report-generator.js`)

**Purpose**: Generate comprehensive markdown quality report

**Responsibilities**:
- Orchestrate all report sections
- Format markdown
- Include all quality dimensions
- Write to file with timestamp

**Key Functions**:
```javascript
async generateReport(qualityData, fixData, state, config)
buildReportSections(data)
formatMarkdown(sections)
async writeReport(content, reportPath)
generateTimestamp()
```

**Report Generation Flow**:
```javascript
async generateReport(qualityData, fixData, state, config) {
  const sections = {
    header: buildHeader(qualityData),
    executiveSummary: buildExecutiveSummary(qualityData, fixData),
    fixSummary: buildFixSummary(fixData, state),
    removalRecommendations: buildRemovalRecommendations(state),
    qualityAnalysis: buildQualityAnalysis(qualityData),
    actionItems: buildActionItems(qualityData, fixData),
    conclusion: buildConclusion(qualityData, fixData)
  };

  const markdown = formatMarkdown(sections);
  const filename = `test-quality-report-${generateTimestamp()}.md`;
  const filepath = path.join(config.reportPath, filename);

  await writeReport(markdown, filepath);

  return filepath;
}
```

---

### 17. State Manager (`src/core/state-manager.js`)

**Purpose**: Persist and retrieve plugin state across executions

**Responsibilities**:
- Save state to disk
- Load state from disk
- Track fix attempts per test
- Maintain fix history

**State Structure**:
```javascript
{
  version: "1.0.0",
  sessionId: "uuid",
  startTime: "2024-01-15T14:30:22Z",
  totalTestRuns: 5,
  testAttempts: {
    "src/utils.test.js::should handle null input": {
      attempts: 2,
      lastError: "Expected 'default', received null",
      fixHistory: [
        { attempt: 1, type: 'assertion', description: 'Updated expected value', success: false },
        { attempt: 2, type: 'deep-analysis', description: 'Fixed null handling in source', success: true }
      ],
      status: "fixed",
      firstAttemptTime: "2024-01-15T14:30:25Z",
      lastAttemptTime: "2024-01-15T14:31:10Z"
    }
  },
  problematicTests: [
    {
      testId: "src/auth.test.js::should authenticate user",
      category: "flaky",
      evidence: [...],
      recommendation: "Remove - timing dependent"
    }
  ]
}
```

**Key Functions**:
```javascript
async loadState()
async saveState(state)
initializeState()
getTestAttemptCount(testId, state)
addFixAttempt(testId, attempt, state)
markTestFixed(testId, state)
markTestProblematic(testId, justification, state)
clearState()
```

---

### 18. Configuration Manager (`src/core/config-manager.js`)

**Purpose**: Load, validate, and provide plugin configuration

**Responsibilities**:
- Load user config from `.claudecode/test-quality-enforcer.json`
- Merge with defaults
- Validate against JSON schema
- Provide config access

**Default Configuration**:
```javascript
{
  "enabled": true,
  "maxAttemptsPerTest": 3,
  "coverageThresholds": {
    "lines": 80,
    "branches": 80,
    "functions": 80,
    "statements": 80
  },
  "performanceThresholds": {
    "maxSuiteTime": 30000,
    "maxTestTime": 1000,
    "avgTestTime": 250
  },
  "excludePatterns": [
    "**/*.integration.test.js",
    "**/*.e2e.test.js"
  ],
  "reportPath": "./test-reports",
  "autoFix": true,
  "verboseLogging": false,
  "gradingThresholds": {
    "A": { "coverage": 90, "performance": 5000, "weakAssertions": 5 },
    "B": { "coverage": 80, "performance": 15000, "weakAssertions": 10 },
    "C": { "coverage": 70, "performance": 30000, "weakAssertions": 25 },
    "D": { "coverage": 60, "performance": 60000, "weakAssertions": 40 }
  }
}
```

**Key Functions**:
```javascript
async loadConfig(projectPath)
validateConfig(config, schema)
mergeWithDefaults(userConfig, defaults)
getConfig()
updateConfig(updates)
```

---

## Data Structures & State Management

### Test Identifier Format

Tests are uniquely identified using the format:
```
{file-path}::{test-name}
```

Examples:
- `src/utils.test.js::should handle null input`
- `tests/auth/login.test.js::Authentication › should reject invalid credentials`

**Generation**:
```javascript
function generateTestId(filePath, testName) {
  return `${filePath}::${testName}`;
}

function parseTestId(testId) {
  const [filePath, ...testNameParts] = testId.split('::');
  return {
    filePath,
    testName: testNameParts.join('::')
  };
}
```

### Failure Data Structure

```javascript
{
  testId: string,
  filePath: string,
  testName: string,
  errorMessage: string,
  stackTrace: string,
  expected: any,
  actual: any,
  framework: 'jest' | 'vitest' | 'mocha',
  lineNumber: number,
  timestamp: string
}
```

### Fix Attempt Record

```javascript
{
  attempt: number,
  type: string, // 'assertion', 'async', 'mock', etc.
  description: string,
  codeChanges: {
    file: string,
    oldCode: string,
    newCode: string,
    linesChanged: [number]
  },
  success: boolean,
  timestamp: string,
  duration: number
}
```

### Quality Evaluation Result

```javascript
{
  dimension: 'coverage' | 'independence' | 'assertion' | 'edge-case' | 'maintainability' | 'performance',
  grade: 'A' | 'B' | 'C' | 'D' | 'F',
  status: 'excellent' | 'good' | 'fair' | 'needs-improvement',
  metrics: object, // Dimension-specific metrics
  issues: array,
  recommendations: array,
  score: number // 0-100
}
```

### State Persistence

**Storage Location**: `.claudecode/test-quality-enforcer-state.json`

**Persistence Strategy**:
- Save after each fix attempt
- Save after quality evaluation
- Auto-save every 30 seconds during fix cycle
- Clear state after successful 100% pass rate + report generation

**Recovery Strategy**:
- If plugin crashes, reload state on next run
- Resume fix attempts from last saved state
- Track session ID to prevent stale state usage

---

## Integration Points

### 1. Claude Code Hook System

**Hook Type**: `PostToolUse`

#### Hook Architecture (Based on Hybrid Memory Bank Pattern)

The plugin follows the proven wrapper pattern from the hybrid-memory-bank plugin:

**Directory Structure**:
```
.claude/hooks/           # Wrapper scripts (bridge to Node.js)
  ├── wrapper.js         # Shared stdin/stdout handler
  └── postToolUse.js     # Bridge to src/hooks/postToolUse.js

src/hooks/              # Actual implementation logic
  └── postToolUse.js    # Test quality enforcer logic
```

**Wrapper Script** (`.claude/hooks/postToolUse.js`):
```javascript
#!/usr/bin/env node

/**
 * postToolUse hook wrapper
 * Bridges Claude Code's shell hook to the JavaScript implementation
 */

const path = require('path');
const { readStdin, writeResponse, writeError, executeHook } = require('./wrapper');

async function main() {
  try {
    // Read input from stdin
    const context = await readStdin();

    // Path to the original hook implementation
    const hookPath = path.resolve(__dirname, '../../src/hooks/postToolUse.js');

    // Execute the original hook
    const result = await executeHook(hookPath, context);

    // Write response to stdout
    writeResponse({
      message: 'PostToolUse hook executed',
      result
    });
  } catch (error) {
    // Write error to stdout
    writeError(error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}
```

**Shared Wrapper Utilities** (`.claude/hooks/wrapper.js`):
```javascript
#!/usr/bin/env node

/**
 * Base wrapper for bridging Claude Code's shell hooks to JavaScript implementations
 * Handles stdin/stdout communication and converts between formats
 */

const fs = require('fs');
const path = require('path');

/**
 * Read JSON from stdin
 */
async function readStdin() {
  return new Promise((resolve, reject) => {
    let data = '';

    process.stdin.setEncoding('utf8');

    process.stdin.on('data', chunk => {
      data += chunk;
    });

    process.stdin.on('end', () => {
      try {
        // Parse JSON input from Claude Code
        const parsed = data ? JSON.parse(data) : {};
        resolve(parsed);
      } catch (error) {
        reject(new Error(`Failed to parse JSON input: ${error.message}`));
      }
    });

    process.stdin.on('error', reject);
  });
}

/**
 * Write response to stdout
 */
function writeResponse(response) {
  // Ensure we have a valid response object
  const output = {
    success: true,
    ...response
  };

  // Write JSON response to stdout for Claude Code
  process.stdout.write(JSON.stringify(output, null, 2));
}

/**
 * Write error to stdout
 */
function writeError(error) {
  const output = {
    success: false,
    error: error.message || String(error)
  };

  process.stdout.write(JSON.stringify(output, null, 2));
}

/**
 * Execute a hook with the given context
 */
async function executeHook(hookPath, context) {
  try {
    // Load the original hook implementation
    const hook = require(hookPath);

    // Capture logger output
    let logOutput = [];
    const captureLogger = {
      log: (...args) => {
        logOutput.push(args.join(' '));
        console.log(...args);
      },
      error: (...args) => {
        logOutput.push(`ERROR: ${args.join(' ')}`);
        console.error(...args);
      },
      warn: (...args) => {
        logOutput.push(`WARN: ${args.join(' ')}`);
        console.warn(...args);
      },
      info: (...args) => {
        logOutput.push(args.join(' '));
        console.log(...args);
      }
    };

    // Merge the incoming context with expected properties
    const enrichedContext = {
      workingDirectory: process.cwd(),
      logger: captureLogger,
      ...context
    };

    // Execute the hook
    let result;
    if (typeof hook === 'function') {
      result = await hook(enrichedContext);
    } else if (hook.execute && typeof hook.execute === 'function') {
      result = await hook.execute(enrichedContext);
    } else {
      throw new Error('Hook does not export a valid function');
    }

    // Include captured log output in the result
    if (logOutput.length > 0) {
      result = {
        ...result,
        logOutput: logOutput.join('\n')
      };
    }

    return result;
  } catch (error) {
    throw new Error(`Hook execution failed: ${error.message}`);
  }
}

module.exports = {
  readStdin,
  writeResponse,
  writeError,
  executeHook
};
```

**settings.json Configuration**:
```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "node .claude/hooks/postToolUse.js"
          }
        ]
      }
    ]
  }
}
```

**Implementation Logic** (`src/hooks/postToolUse.js`):
```javascript
/**
 * PostToolUse Hook
 *
 * Triggers after test execution commands
 * Analyzes results, fixes failing tests, and generates quality reports
 */

const StateManager = require('../core/state-manager');
const ConfigManager = require('../core/config-manager');
const PluginOrchestrator = require('../core/plugin-orchestrator');

/**
 * Check if this is a test execution command
 */
function isTestCommand(toolName, params) {
  if (toolName !== 'Bash') return false;

  const command = params.command || '';
  const testPatterns = [
    /npm\s+(run\s+)?test/,
    /yarn\s+test/,
    /pnpm\s+test/,
    /npx\s+(jest|vitest|mocha)/,
    /node\s+--test/
  ];

  return testPatterns.some(pattern => pattern.test(command));
}

/**
 * Main hook handler
 */
async function onPostToolUse(context) {
  const { toolName, parameters, output, workingDirectory, logger } = context;

  // Only process test execution commands
  if (!isTestCommand(toolName, parameters)) {
    return { triggered: false, reason: 'not_test_command' };
  }

  try {
    // Load configuration
    const config = await ConfigManager.loadConfig(workingDirectory);

    if (!config.enabled) {
      return { triggered: false, reason: 'plugin_disabled' };
    }

    // Load state
    const state = new StateManager(workingDirectory);
    await state.loadState();

    // Create orchestrator
    const orchestrator = new PluginOrchestrator(workingDirectory, config, state, logger);

    // Process test execution
    const result = await orchestrator.processTestExecution({
      command: parameters.command,
      output: output.stdout,
      exitCode: output.exitCode
    });

    // Log results for Claude to see
    if (result.passRate === 100) {
      logger.info('\n✓ Test suite at 100% pass rate');
      logger.info(`📊 Quality report: ${result.reportPath}`);
    } else {
      logger.info(`\n🔧 Fixed ${result.testsFixed} test(s)`);
      logger.info(`⚠️  ${result.testsFlagged} test(s) flagged for review`);
    }

    return {
      triggered: true,
      success: true,
      ...result
    };

  } catch (error) {
    logger.error('Test Quality Enforcer failed:', error.message);

    return {
      triggered: true,
      success: false,
      error: error.message
    };
  }
}

module.exports = onPostToolUse;
```

#### Key Implementation Principles

✅ **DO**:
1. **Use shebang**: `#!/usr/bin/env node` at the top of wrapper scripts
2. **Return JSON**: Always write valid JSON to stdout
3. **Handle errors gracefully**: Never crash, always return structured error
4. **Capture logs**: Include logger output in response for Claude to see
5. **Provide context**: Enrich context with workingDirectory and logger
6. **Use matcher**: Filter by tool type (e.g., "Bash") for efficiency
7. **Check command patterns**: Validate it's actually a test command
8. **Track state**: Persist state for crash recovery

❌ **DON'T**:
1. **Return plain text**: Must be JSON
2. **Block indefinitely**: Add timeouts for long operations
3. **Assume formats**: Parse tool output defensively
4. **Modify files without backup**: Always backup before changing
5. **Skip error handling**: Wrap everything in try/catch
6. **Use console for communication**: Use logger, output goes to Claude

#### Response Format

The hook MUST return structured JSON:

```javascript
// Success response
{
  success: true,
  message: "Description of what happened",
  result: {
    triggered: true,
    testsFixed: 3,
    testsFlagged: 1,
    passRate: 100,
    reportPath: "./test-reports/test-quality-report-xxx.md"
  }
}

// Error response
{
  success: false,
  error: "Error message describing what went wrong"
}
```

#### Context Structure

Claude Code provides this context via stdin:

```javascript
{
  toolName: "Bash",
  parameters: {
    command: "npm test",
    description: "Run tests",
    timeout: 120000
  },
  output: {
    stdout: "Test output...",
    stderr: "Error output...",
    exitCode: 0
  },
  workingDirectory: "/path/to/project" // Added by wrapper
}
```

### 2. File System Integration

**Read Operations**:
- Test files (for analysis and fixing)
- Source files (to understand expected behavior)
- Coverage reports (JSON/LCOV formats)
- `package.json` (framework detection)

**Write Operations**:
- Fix applied to test files
- Quality reports (markdown)
- State persistence (JSON)
- Configuration (if modified)

**File System Utilities**:
```javascript
async readTestFile(filePath)
async writeTestFile(filePath, content)
async backupFile(filePath) // Before making changes
async restoreFile(filePath) // If fix fails catastrophically
async ensureDirectoryExists(dirPath)
```

### 3. Test Framework Integration

**Jest**:
- Command: `npx jest`, `npm test` (if jest configured)
- Output parsing: Jest CLI format
- Coverage: Built-in `--coverage` flag
- Re-running: `npx jest --testPathPattern={file} --testNamePattern={name}`

**Vitest**:
- Command: `npx vitest`, `npm test` (if vitest configured)
- Output parsing: Vitest CLI format
- Coverage: Built-in `--coverage` flag
- Re-running: `npx vitest --run {file} -t "{name}"`

**Mocha**:
- Command: `npx mocha`, `npm test` (if mocha configured)
- Output parsing: Mocha spec/tap format
- Coverage: NYC integration
- Re-running: `npx mocha {file} --grep "{name}"`

**Framework Detection Logic**:
```javascript
async detectFramework(projectPath) {
  const packageJson = await readPackageJson(projectPath);

  if (packageJson.devDependencies?.jest || packageJson.dependencies?.jest) {
    return 'jest';
  }

  if (packageJson.devDependencies?.vitest || packageJson.dependencies?.vitest) {
    return 'vitest';
  }

  if (packageJson.devDependencies?.mocha || packageJson.dependencies?.mocha) {
    return 'mocha';
  }

  return 'unknown';
}
```

### 4. Coverage Tool Integration

**Detection Priority**:
1. Check for NYC configuration (`.nycrc`, `nyc` in package.json)
2. Check for c8 configuration
3. Check for framework built-in coverage (Jest/Vitest)

**Coverage Report Parsing**:
```javascript
async parseCoverageReport(projectPath, tool) {
  const coveragePath = findCoverageReport(projectPath, tool);

  if (!coveragePath) {
    return null;
  }

  const adapter = getCoverageAdapter(tool);
  return await adapter.parse(coveragePath);
}
```

### 5. AST (Abstract Syntax Tree) Integration

**Use Cases**:
- Analyze test structure
- Detect assertion patterns
- Identify mock usage
- Find global variable usage
- Measure code complexity

**Library**: `@babel/parser` + `@babel/traverse`

**Example Usage**:
```javascript
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

function analyzeTestFile(code) {
  const ast = parser.parse(code, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript']
  });

  const assertions = [];

  traverse(ast, {
    CallExpression(path) {
      if (path.node.callee.name === 'expect') {
        assertions.push(extractAssertion(path.node));
      }
    }
  });

  return { assertions };
}
```

---

## Phase-by-Phase Implementation

### Phase 0: Project Setup (Week 1, Days 1-2)

**Goal**: Initialize project structure and development environment

**Tasks**:

1. **Initialize npm project**
   - Create `package.json` with plugin metadata
   - Set up package scripts
   - Configure linting (ESLint)
   - Configure formatting (Prettier)

2. **Create directory structure**
   - Create all directories as per file structure
   - Set up `.gitignore`
   - Initialize `README.md`

3. **Install dependencies**
   - Core: `@babel/parser`, `@babel/traverse`
   - Testing: `jest`, `@types/jest`
   - Utilities: `glob`, `minimatch`, `chalk`
   - Validation: `ajv` (JSON schema validation)

4. **Set up development tools**
   - Configure Jest for plugin tests
   - Set up TypeScript types (JSDoc or .d.ts)
   - Configure CI/CD pipeline (GitHub Actions)

**Deliverables**:
- Working project structure
- Passing example test
- Documentation templates

**Success Criteria**:
- `npm install` completes successfully
- `npm test` runs and passes
- All directories created

---

### Phase 1: Core Infrastructure (Week 1, Days 3-5)

**Goal**: Build foundational systems for configuration, state, and logging

**Tasks**:

1. **Implement Configuration Manager** (`src/core/config-manager.js`)
   - Create default configuration
   - Build JSON schema for validation
   - Implement config loading with defaults merging
   - Add config validation
   - Write unit tests

2. **Implement State Manager** (`src/core/state-manager.js`)
   - Design state structure
   - Implement save/load functions
   - Add state initialization
   - Implement test attempt tracking
   - Add state clearing
   - Write unit tests

3. **Implement Logging System** (`src/utils/logger.js`)
   - Create logger with levels (debug, info, warn, error)
   - Implement verbose mode
   - Add structured logging
   - Include timestamps
   - Write unit tests

4. **Implement Utility Functions** (`src/utils/`)
   - File utilities (read, write, backup, restore)
   - Test identifier generation/parsing
   - Timestamp utilities
   - Validation utilities
   - Write unit tests

**Deliverables**:
- Working configuration system
- Persistent state management
- Comprehensive logging
- Utility function library

**Success Criteria**:
- Config loads and validates correctly
- State persists across runs
- Logging captures all events
- All utilities have 100% test coverage

**Testing Focus**:
- Config validation with invalid schemas
- State corruption recovery
- File system error handling

---

### Phase 2: Test Detection & Parsing (Week 2)

**Goal**: Detect test executions and parse output from all supported frameworks

**Tasks**:

1. **Implement Test Detector** (`src/detection/test-detector.js`)
   - Define command patterns (regex)
   - Implement pattern matching
   - Add exclude pattern support
   - Write unit tests with various command formats

2. **Implement Framework Detector** (`src/detection/framework-detector.js`)
   - Parse `package.json` for framework
   - Detect from command patterns
   - Implement fallback detection
   - Write unit tests

3. **Implement Jest Parser** (`src/parsers/jest-parser.js`)
   - Parse Jest CLI output format
   - Extract failure details (file, test, error, stack)
   - Parse expected vs actual values
   - Handle snapshot failures
   - Write unit tests with real Jest output fixtures

4. **Implement Vitest Parser** (`src/parsers/vitest-parser.js`)
   - Parse Vitest CLI output
   - Extract failure details
   - Handle Vitest-specific errors
   - Write unit tests

5. **Implement Mocha Parser** (`src/parsers/mocha-parser.js`)
   - Parse Mocha spec output
   - Extract failure details
   - Handle Mocha-specific errors
   - Write unit tests

6. **Implement Generic Parser** (`src/parsers/generic-parser.js`)
   - Basic parsing for unknown frameworks
   - Best-effort failure extraction
   - Write unit tests

7. **Implement Parser Factory** (`src/parsers/output-parser-factory.js`)
   - Factory pattern for parser selection
   - Framework detection from output
   - Fallback to generic parser
   - Write unit tests

**Deliverables**:
- Working test detection
- Framework-specific parsers for Jest, Vitest, Mocha
- Parser factory with automatic selection

**Success Criteria**:
- All test commands correctly detected
- Parsers extract all failure details accurately
- Parser factory selects correct parser
- 100% test coverage for all parsers

**Testing Focus**:
- Various test output formats
- Edge cases (no failures, all failures, syntax errors)
- Malformed output handling

**Test Fixtures Needed**:
```
tests/fixtures/sample-test-outputs/
  jest-all-pass.txt
  jest-some-fail.txt
  jest-snapshot-fail.txt
  vitest-all-pass.txt
  vitest-some-fail.txt
  mocha-all-pass.txt
  mocha-some-fail.txt
```

---

### Phase 3: Fix Attempt System (Week 3-4)

**Goal**: Implement the 3-tier fix attempt workflow

#### Sub-Phase 3a: Foundation (Week 3, Days 1-2)

**Tasks**:

1. **Implement Test Runner** (`src/fixer/test-runner.js`)
   - Execute single test by ID
   - Execute full test suite
   - Parse re-run results
   - Handle timeouts
   - Write unit tests

2. **Implement Test Analyzer** (`src/fixer/test-analyzer.js`)
   - Read test file
   - Parse test code with AST
   - Read related source file
   - Extract test purpose
   - Write unit tests

3. **Implement Fix Orchestrator** (`src/fixer/fix-orchestrator.js`)
   - Main fix loop (3 attempts)
   - Delegate to attempt handlers
   - Track attempt history
   - Update state after each attempt
   - Write unit tests

**Deliverables**:
- Test execution system
- Test analysis utilities
- Fix orchestration framework

**Success Criteria**:
- Can run individual tests
- Can analyze test structure
- Fix orchestrator manages attempt flow

#### Sub-Phase 3b: Attempt 1 - Direct Fix (Week 3, Days 3-4)

**Tasks**:

1. **Implement Assertion Fixer** (`src/fixer/fix-strategies/assertion-fixer.js`)
   - Detect assertion mismatches
   - Update expected values
   - Handle different assertion types
   - Write unit tests

2. **Implement Async Fixer** (`src/fixer/fix-strategies/async-fixer.js`)
   - Detect missing awaits
   - Add await keywords
   - Fix promise chains
   - Write unit tests

3. **Implement Mock Fixer** (`src/fixer/fix-strategies/mock-fixer.js`)
   - Detect mock configuration issues
   - Fix mock return values
   - Update mock implementations
   - Write unit tests

4. **Implement Snapshot Fixer** (`src/fixer/fix-strategies/snapshot-fixer.js`)
   - Detect snapshot mismatches
   - Update snapshots (with caution)
   - Verify snapshot validity
   - Write unit tests

5. **Implement Syntax Fixer** (`src/fixer/fix-strategies/syntax-fixer.js`)
   - Detect syntax errors
   - Apply common syntax fixes
   - Write unit tests

6. **Integrate into Attempt 1** (`src/fixer/attempt-1-direct-fix.js`)
   - Analyze failure type
   - Select appropriate strategy
   - Apply fix
   - Return fix description
   - Write integration tests

**Deliverables**:
- All fix strategies implemented
- Attempt 1 handler complete

**Success Criteria**:
- Each strategy fixes its target issue type
- Attempt 1 selects correct strategy
- Integration tests pass

#### Sub-Phase 3c: Attempt 2 - Deep Analysis (Week 3, Day 5 - Week 4, Day 2)

**Tasks**:

1. **Implement Flaky Test Detector** (`src/fixer/categorizers/flaky-test-detector.js`)
   - Detect timing keywords
   - Analyze randomness
   - Check external dependencies
   - Run multiple times for consistency
   - Write unit tests

2. **Implement Implementation Detail Detector** (`src/fixer/categorizers/implementation-detector.js`)
   - Detect private method testing
   - Identify internal state testing
   - Compare with public API
   - Write unit tests

3. **Implement Duplicate Detector** (`src/fixer/categorizers/duplicate-detector.js`)
   - Compare test coverage
   - Detect redundant assertions
   - Identify overlapping tests
   - Write unit tests

4. **Implement Problematic Classifier** (`src/fixer/categorizers/problematic-classifier.js`)
   - Categorize issues (fixable, flaky, duplicate, etc.)
   - Generate evidence
   - Provide recommendations
   - Write unit tests

5. **Integrate into Attempt 2** (`src/fixer/attempt-2-deep-analysis.js`)
   - Perform deep analysis
   - Categorize issue
   - Apply targeted fix based on category
   - Generate detailed fix description
   - Write integration tests

**Deliverables**:
- All categorizers implemented
- Attempt 2 handler complete

**Success Criteria**:
- Categorizers accurately identify issue types
- Attempt 2 applies appropriate fixes
- Evidence generation is comprehensive

#### Sub-Phase 3d: Attempt 3 - Last Resort (Week 4, Days 3-4)

**Tasks**:

1. **Implement Last Resort Handler** (`src/fixer/attempt-3-last-resort.js`)
   - Make aggressive fix attempts
   - Flag clearly problematic tests
   - Generate removal justification
   - Document evidence
   - Write unit tests

2. **Implement Removal Justification Generator**
   - Build structured justification
   - Categorize removal reason
   - Assess impact if removed
   - Provide recommendation
   - Write unit tests

**Deliverables**:
- Attempt 3 handler complete
- Removal justification system

**Success Criteria**:
- Attempt 3 makes final fixes
- Problematic tests flagged with evidence
- Removal justifications are actionable

#### Sub-Phase 3e: Integration Testing (Week 4, Day 5)

**Tasks**:

1. **Create end-to-end fix tests**
   - Test full 3-attempt cycle
   - Test successful fix on attempt 1, 2, 3
   - Test flagging as problematic
   - Test state persistence across attempts

2. **Create fixture test suites**
   - Failing tests for each fix type
   - Problematic tests for each category
   - Real-world test examples

**Deliverables**:
- Comprehensive integration tests
- Real-world test fixtures

**Success Criteria**:
- End-to-end tests pass
- All fix types successfully applied
- State correctly persisted

---

### Phase 4: Quality Evaluation System (Week 5)

**Goal**: Implement all 6 quality evaluation dimensions

#### Sub-Phase 4a: Coverage Evaluator (Week 5, Days 1-2)

**Tasks**:

1. **Implement Coverage Tool Detector** (`src/quality/coverage-integration/coverage-tool-detector.js`)
   - Detect NYC
   - Detect c8
   - Detect Jest coverage
   - Detect Vitest coverage
   - Write unit tests

2. **Implement Coverage Adapters**
   - NYC adapter (`nyc-adapter.js`)
   - c8 adapter (`c8-adapter.js`)
   - Jest coverage adapter (`jest-coverage-adapter.js`)
   - Write unit tests for each

3. **Implement Coverage Evaluator** (`src/quality/evaluators/coverage-evaluator.js`)
   - Parse coverage data
   - Identify low coverage files
   - Generate recommendations
   - Calculate grade
   - Write unit tests

**Deliverables**:
- Coverage tool detection
- Coverage parsing adapters
- Coverage evaluation

**Success Criteria**:
- All coverage tools correctly detected
- Coverage data accurately parsed
- Grade calculated correctly

#### Sub-Phase 4b: Other Evaluators (Week 5, Days 3-5)

**Tasks**:

1. **Implement Independence Evaluator** (`src/quality/evaluators/independence-evaluator.js`)
   - Check test order dependencies
   - Analyze shared state
   - Check setup/teardown patterns
   - Run tests in random order
   - Write unit tests

2. **Implement Assertion Evaluator** (`src/quality/evaluators/assertion-evaluator.js`)
   - Categorize assertions
   - Identify weak assertions
   - Check for missing assertions
   - Write unit tests

3. **Implement Edge Case Evaluator** (`src/quality/evaluators/edge-case-evaluator.js`)
   - Detect boundary tests
   - Check null handling
   - Analyze error conditions
   - Identify missing edge cases
   - Write unit tests

4. **Implement Maintainability Evaluator** (`src/quality/evaluators/maintainability-evaluator.js`)
   - Analyze test structure
   - Check naming conventions
   - Detect code duplication
   - Measure test complexity
   - Write unit tests

5. **Implement Performance Evaluator** (`src/quality/evaluators/performance-evaluator.js`)
   - Measure suite time
   - Identify slow tests
   - Detect optimization opportunities
   - Write unit tests

6. **Implement Grader** (`src/quality/grading/grader.js`)
   - Convert metrics to grades (A-F)
   - Apply thresholds
   - Calculate overall grade
   - Write unit tests

7. **Implement Quality Orchestrator** (`src/quality/quality-orchestrator.js`)
   - Run all evaluators
   - Aggregate results
   - Calculate overall grade
   - Write integration tests

**Deliverables**:
- All 6 evaluators implemented
- Grading system complete
- Quality orchestrator working

**Success Criteria**:
- Each evaluator produces accurate results
- Grades reflect quality appropriately
- Orchestrator coordinates all evaluations

---

### Phase 5: Report Generation (Week 6, Days 1-2)

**Goal**: Generate comprehensive quality reports

**Tasks**:

1. **Implement Report Section Builders** (`src/report/sections/`)
   - Executive summary builder
   - Fix summary builder
   - Removal recommendations builder
   - Quality analysis builder
   - Action items builder
   - Conclusion builder
   - Write unit tests for each

2. **Implement Markdown Formatter** (`src/report/formatters/markdown-formatter.js`)
   - Format headers
   - Format tables
   - Format lists
   - Format code blocks
   - Write unit tests

3. **Implement Table Formatter** (`src/report/formatters/table-formatter.js`)
   - Generate markdown tables
   - Handle alignment
   - Format data
   - Write unit tests

4. **Implement Report Generator** (`src/report/report-generator.js`)
   - Orchestrate section building
   - Assemble complete report
   - Write to file with timestamp
   - Write unit tests

5. **Implement Report Writer** (`src/report/report-writer.js`)
   - Ensure report directory exists
   - Generate filename with timestamp
   - Write markdown file
   - Write unit tests

**Deliverables**:
- All report sections implemented
- Report formatting utilities
- Complete report generator

**Success Criteria**:
- Generated reports match specification
- All sections present and formatted correctly
- Reports written to correct location

**Testing Focus**:
- Report structure validation
- Markdown formatting correctness
- File writing error handling

---

### Phase 6: Hook Integration & Orchestration (Week 6, Days 3-4)

**Goal**: Integrate all components into Claude Code hook system

**Tasks**:

1. **Implement Plugin Orchestrator** (`src/core/plugin-orchestrator.js`)
   - Coordinate all 3 phases
   - Manage workflow state
   - Handle errors gracefully
   - Provide user feedback
   - Write integration tests

2. **Implement Hook Handler** (`src/core/hook-handler.js`)
   - Register post-tool-use hook
   - Detect test executions
   - Delegate to orchestrator
   - Handle plugin lifecycle
   - Write integration tests

3. **Implement Main Entry Point** (`src/index.js`)
   - Plugin activation
   - Hook registration
   - Configuration initialization
   - Write integration tests

4. **Implement User Communication**
   - Progress messages during fixes
   - Summary messages after completion
   - Error messages
   - Write unit tests

**Deliverables**:
- Complete plugin orchestration
- Hook integration
- User communication system

**Success Criteria**:
- Plugin activates correctly
- Hook receives test executions
- Full workflow executes end-to-end
- User receives clear feedback

---

### Phase 7: Testing & Quality Assurance (Week 6, Day 5 - Week 7)

**Goal**: Comprehensive testing and bug fixing

**Tasks**:

1. **Unit Test Coverage** (Target: 90%+)
   - Review all modules
   - Add missing unit tests
   - Achieve coverage targets

2. **Integration Testing**
   - End-to-end workflow tests
   - Jest integration tests
   - Vitest integration tests
   - Mocha integration tests

3. **Edge Case Testing**
   - No tests in project
   - All tests pass initially
   - All tests fail
   - Mixed pass/fail
   - Framework not detected
   - Coverage tool not available

4. **Error Handling Testing**
   - File system errors
   - Test execution failures
   - Parser errors
   - State corruption
   - Configuration errors

5. **Performance Testing**
   - Large test suites (1000+ tests)
   - Long-running tests
   - Memory usage
   - State persistence overhead

6. **Bug Fixes**
   - Fix all discovered bugs
   - Update tests
   - Document fixes

**Deliverables**:
- 90%+ test coverage
- All integration tests passing
- Documented edge cases
- Performance benchmarks

**Success Criteria**:
- All tests pass
- Coverage targets met
- No known critical bugs
- Performance acceptable

---

### Phase 8: Documentation & Release Preparation (Week 8)

**Goal**: Complete documentation and prepare for release

**Tasks**:

1. **User Documentation**
   - Update `README.md` with usage examples
   - Create configuration guide (`docs/configuration.md`)
   - Create troubleshooting guide (`docs/troubleshooting.md`)
   - Add example reports

2. **Developer Documentation**
   - Create architecture documentation (`docs/architecture.md`)
   - Create API documentation (`docs/api.md`)
   - Update `CONTRIBUTING.md`
   - Document extension points

3. **Configuration Examples**
   - Provide example configurations
   - Document all configuration options
   - Add validation examples

4. **Release Preparation**
   - Finalize version number
   - Create changelog
   - Prepare release notes
   - Tag release

**Deliverables**:
- Complete user documentation
- Developer documentation
- Example configurations
- Release notes

**Success Criteria**:
- All documentation complete and accurate
- Examples work as documented
- Release process ready

---

## Technical Challenges & Solutions

### Challenge 1: Parsing Diverse Test Output Formats

**Problem**: Different test frameworks produce vastly different output formats, and even the same framework can vary based on configuration (verbose, silent, TAP, JSON, etc.).

**Solution**:
- **Framework-Specific Parsers**: Create dedicated parsers for each major framework
- **Regex-Based Extraction**: Use robust regex patterns to extract key information
- **Fallback Generic Parser**: Implement best-effort parsing for unknown formats
- **Output Format Detection**: Detect output format from content patterns
- **Test Fixtures**: Maintain comprehensive test fixtures for all formats

**Implementation**:
```javascript
class JestParser {
  parse(output) {
    // Try JSON format first (jest --json)
    if (this.isJsonFormat(output)) {
      return this.parseJsonFormat(output);
    }

    // Fall back to text parsing
    return this.parseTextFormat(output);
  }

  parseTextFormat(output) {
    const failures = [];
    const failureBlocks = output.split(/FAIL\s+/);

    for (const block of failureBlocks) {
      const failure = this.extractFailure(block);
      if (failure) failures.push(failure);
    }

    return { failures, /* ... */ };
  }
}
```

**Mitigation**:
- Test parsers with real-world output samples
- Handle malformed output gracefully
- Log unparseable output for debugging
- Allow users to provide custom parsers

---

### Challenge 2: Determining Correct Fix Without Breaking Other Tests

**Problem**: Fixing one test might break others, especially if tests share state or the fix changes behavior too broadly.

**Solution**:
- **Incremental Testing**: Re-run full test suite after each fix
- **Rollback on Regression**: If fix breaks other tests, rollback and try different approach
- **File Backup**: Backup files before making changes
- **Impact Analysis**: Analyze which other tests might be affected
- **Conservative Fixes**: Prefer specific, narrow fixes over broad changes

**Implementation**:
```javascript
async applyFix(testFile, fix) {
  // Backup original file
  await backupFile(testFile);

  try {
    // Apply fix
    await writeFile(testFile, fix.newCode);

    // Run full test suite
    const result = await runAllTests();

    if (result.newFailures.length > 0) {
      // Fix caused regressions
      await restoreFile(testFile);
      return { success: false, reason: 'caused-regressions' };
    }

    return { success: true };
  } catch (error) {
    // Restore on error
    await restoreFile(testFile);
    throw error;
  }
}
```

**Mitigation**:
- Limit scope of fixes
- Track regression history
- Flag tests that cause cascading failures
- Provide user override options

---

### Challenge 3: Accurate Detection of Flaky Tests

**Problem**: Flaky tests can pass sometimes and fail other times, making it hard to distinguish from legitimate failures.

**Solution**:
- **Multiple Runs**: Run failing test multiple times (e.g., 5 times)
- **Consistency Tracking**: Track pass/fail pattern
- **Timing Analysis**: Look for timing-related keywords
- **Randomness Detection**: Detect usage of `Math.random()`, `Date.now()`, etc.
- **External Dependency Detection**: Check for network calls, file I/O

**Implementation**:
```javascript
async detectFlakiness(testId, failure) {
  const runs = 5;
  const results = [];

  for (let i = 0; i < runs; i++) {
    const result = await runTest(testId);
    results.push(result.passed);
  }

  const passCount = results.filter(r => r).length;
  const failCount = runs - passCount;

  // Flaky if sometimes passes, sometimes fails
  if (passCount > 0 && failCount > 0) {
    return {
      isFlaky: true,
      consistency: passCount / runs,
      evidence: `Passed ${passCount}/${runs} times`
    };
  }

  // Also check for timing keywords
  const testCode = await readTestFile(failure.filePath);
  const hasTimingKeywords = /setTimeout|setInterval|Date\.now|Math\.random/i.test(testCode);

  if (hasTimingKeywords) {
    return {
      isPotentiallyFlaky: true,
      evidence: 'Contains timing-dependent code'
    };
  }

  return { isFlaky: false };
}
```

**Mitigation**:
- Configurable consistency threshold
- User review of flakiness detection
- Track historical flakiness
- Provide detailed evidence

---

### Challenge 4: Distinguishing Implementation Details from Behavior

**Problem**: Tests that test implementation details (private methods, internal state) should potentially be removed, but it's hard to distinguish programmatically.

**Solution**:
- **Public API Analysis**: Compare what test accesses vs public API
- **Private Method Detection**: Detect testing of methods starting with `_` or in closures
- **Internal State Access**: Detect direct state manipulation
- **Test Naming Analysis**: Look for keywords like "internal", "private"
- **Source Code Comparison**: Compare test coverage with public interface

**Implementation**:
```javascript
function testsImplementationDetails(testCode, sourceCode) {
  const evidence = [];

  // Parse both files
  const testAST = parseAST(testCode);
  const sourceAST = parseAST(sourceCode);

  // Extract public API from source
  const publicAPI = extractPublicAPI(sourceAST);

  // Find what test is accessing
  const accessedMembers = extractAccessedMembers(testAST);

  // Check if test accesses non-public members
  const privateAccess = accessedMembers.filter(m => !publicAPI.includes(m));

  if (privateAccess.length > 0) {
    evidence.push(`Accesses private members: ${privateAccess.join(', ')}`);
  }

  // Check for underscore-prefixed method access
  const underscoreMethods = accessedMembers.filter(m => m.startsWith('_'));
  if (underscoreMethods.length > 0) {
    evidence.push(`Tests private methods: ${underscoreMethods.join(', ')}`);
  }

  return {
    testsImplementation: evidence.length > 0,
    evidence
  };
}
```

**Mitigation**:
- Conservative detection (prefer false negatives)
- Provide evidence for user review
- Allow configuration of what counts as "public"
- User confirmation before removal

---

### Challenge 5: Generating Actionable Quality Recommendations

**Problem**: Generic recommendations like "improve coverage" aren't helpful. Need specific, actionable guidance.

**Solution**:
- **Specific File Targeting**: Identify exact files needing tests
- **Example Test Snippets**: Provide example test code
- **Missing Edge Case Identification**: List specific edge cases to test
- **Priority Ranking**: Rank recommendations by impact
- **Context-Aware Suggestions**: Tailor to project patterns

**Implementation**:
```javascript
function generateCoverageRecommendations(coverageData) {
  const recommendations = [];

  for (const file of coverageData.lowCoverageFiles) {
    const uncoveredLines = file.uncoveredLines;
    const analysis = analyzeUncoveredCode(file.path, uncoveredLines);

    if (analysis.type === 'error-handling') {
      recommendations.push({
        priority: 'high',
        file: file.path,
        issue: `Error handling not tested (lines ${uncoveredLines.join(', ')})`,
        suggestion: `Add tests for error cases`,
        example: generateErrorTestExample(file.path, analysis)
      });
    }

    if (analysis.type === 'edge-case') {
      recommendations.push({
        priority: 'medium',
        file: file.path,
        issue: `Edge cases not covered (lines ${uncoveredLines.join(', ')})`,
        suggestion: `Add tests for boundary values: ${analysis.boundaries.join(', ')}`,
        example: generateEdgeCaseExample(file.path, analysis)
      });
    }
  }

  return recommendations.sort((a, b) => priorityScore(a) - priorityScore(b));
}
```

**Mitigation**:
- Focus on highest-impact recommendations first
- Limit number of recommendations to prevent overwhelm
- Group similar recommendations
- Provide learning resources

---

### Challenge 6: Performance at Scale (Large Test Suites)

**Problem**: Projects with 1000+ tests may take a long time to analyze and fix.

**Solution**:
- **Parallel Processing**: Analyze multiple tests concurrently
- **Incremental Analysis**: Only re-analyze changed files
- **Caching**: Cache AST parsing results
- **Lazy Loading**: Only load files when needed
- **Progress Reporting**: Show progress for long operations
- **Timeouts**: Configurable timeouts for long-running operations

**Implementation**:
```javascript
async function analyzeTestSuite(testFiles, config) {
  const batchSize = 10;
  const results = [];

  // Process in batches
  for (let i = 0; i < testFiles.length; i += batchSize) {
    const batch = testFiles.slice(i, i + batchSize);

    // Parallel processing within batch
    const batchResults = await Promise.all(
      batch.map(file => analyzeTestFile(file))
    );

    results.push(...batchResults);

    // Report progress
    logger.info(`Analyzed ${Math.min(i + batchSize, testFiles.length)}/${testFiles.length} test files`);
  }

  return results;
}

// Caching
const astCache = new Map();

function parseASTCached(filePath, code) {
  const cacheKey = `${filePath}:${hashCode(code)}`;

  if (astCache.has(cacheKey)) {
    return astCache.get(cacheKey);
  }

  const ast = parseAST(code);
  astCache.set(cacheKey, ast);
  return ast;
}
```

**Mitigation**:
- Configurable batch sizes
- Memory management (clear caches periodically)
- Skip analysis for excluded patterns
- Provide "quick mode" for faster analysis

---

### Challenge 7: Handling Intentionally Failing Tests

**Problem**: Some tests are supposed to fail (e.g., testing that errors are thrown), and the plugin shouldn't try to "fix" them.

**Solution**:
- **Naming Convention Detection**: Tests with "should throw", "should reject", "should fail"
- **Assertion Type Detection**: `expect().toThrow()`, `expect().rejects`
- **Comment Detection**: `// This test should fail`
- **Error Test Patterns**: Recognize patterns of intentional failure testing

**Implementation**:
```javascript
function isIntentionalFailure(testCode, testName, assertion) {
  // Check test name
  const failureKeywords = ['throw', 'reject', 'fail', 'error', 'invalid'];
  const nameIndicatesFailure = failureKeywords.some(kw =>
    testName.toLowerCase().includes(kw)
  );

  // Check assertion type
  const errorAssertions = ['toThrow', 'rejects', 'toThrowError'];
  const hasErrorAssertion = errorAssertions.some(a => testCode.includes(a));

  // Check comments
  const hasIntentionalComment = /\/\/.*(?:should fail|expected to fail)/i.test(testCode);

  return nameIndicatesFailure || hasErrorAssertion || hasIntentionalComment;
}

// In fix logic
if (isIntentionalFailure(testCode, testName, assertion)) {
  logger.info(`Skipping fix for intentionally failing test: ${testName}`);
  return { skip: true, reason: 'intentional-failure' };
}
```

**Mitigation**:
- Conservative detection
- Allow user configuration of patterns
- Log skipped tests
- Provide override mechanism

---

## Testing Strategy

### Unit Testing

**Coverage Target**: 90%+

**Approach**:
- Test each module in isolation
- Mock dependencies
- Test happy path and error cases
- Use descriptive test names

**Example Structure**:
```javascript
describe('JestParser', () => {
  describe('parse', () => {
    it('should extract failure details from Jest output', () => {
      const output = readFixture('jest-failure.txt');
      const result = parser.parse(output);

      expect(result.failures).toHaveLength(2);
      expect(result.failures[0]).toMatchObject({
        filePath: 'src/utils.test.js',
        testName: 'should handle null input',
        errorMessage: expect.stringContaining('toBe')
      });
    });

    it('should handle malformed output gracefully', () => {
      const output = 'garbage output';
      const result = parser.parse(output);

      expect(result.failures).toEqual([]);
      expect(result.parseError).toBeDefined();
    });
  });
});
```

**Tools**:
- Jest for test runner
- `jest-mock` for mocking
- Coverage with `jest --coverage`

---

### Integration Testing

**Coverage Target**: All major workflows

**Approach**:
- Test component interactions
- Use real test files (fixtures)
- Test end-to-end workflows
- Minimal mocking

**Example Structure**:
```javascript
describe('End-to-End Fix Workflow', () => {
  it('should fix failing test and achieve 100% pass rate', async () => {
    // Setup: Create failing test
    const testFile = createFixture('failing-test.js');

    // Execute: Run plugin
    const orchestrator = new PluginOrchestrator(config);
    const result = await orchestrator.processTestExecution({
      command: 'npm test',
      output: readFixture('jest-failure-output.txt')
    });

    // Verify: Test is fixed
    expect(result.passRate).toBe(100);
    expect(result.fixedTests).toHaveLength(1);
    expect(result.reportPath).toMatch(/test-quality-report-/);

    // Verify: Report generated
    const report = readFile(result.reportPath);
    expect(report).toContain('## Fix Summary');
    expect(report).toContain('Overall Grade:');
  });
});
```

---

### Fixture-Based Testing

**Approach**:
- Maintain realistic test examples
- Cover all frameworks
- Include various failure types
- Keep fixtures updated

**Fixture Organization**:
```
tests/fixtures/
  sample-test-outputs/
    jest/
      all-pass.txt
      assertion-failure.txt
      async-failure.txt
      snapshot-failure.txt
    vitest/
      all-pass.txt
      failure.txt
    mocha/
      spec-pass.txt
      spec-fail.txt
  sample-test-files/
    failing-assertion.test.js
    failing-async.test.js
    flaky-test.test.js
    implementation-details.test.js
  sample-coverage-reports/
    jest-coverage.json
    nyc-coverage.json
    c8-coverage.json
```

---

### Manual Testing Checklist

Before release, manually verify:

- [ ] Plugin activates in Claude Code
- [ ] Detects test execution from various commands
- [ ] Fixes common assertion failures
- [ ] Fixes async/await issues
- [ ] Detects and flags flaky tests
- [ ] Generates quality report with all sections
- [ ] Reports include actionable recommendations
- [ ] Configuration file is respected
- [ ] State persists across sessions
- [ ] Error messages are helpful
- [ ] Performance is acceptable on large suites
- [ ] Works with Jest projects
- [ ] Works with Vitest projects
- [ ] Works with Mocha projects
- [ ] Coverage integration works
- [ ] Handles projects without coverage tools

---

## Dependencies & Prerequisites

### Runtime Dependencies

```json
{
  "dependencies": {
    "@babel/parser": "^7.23.0",
    "@babel/traverse": "^7.23.0",
    "glob": "^10.3.0",
    "minimatch": "^9.0.0",
    "chalk": "^5.3.0",
    "ajv": "^8.12.0"
  }
}
```

**Dependency Justification**:
- `@babel/parser`: Parse JavaScript/TypeScript test files into AST
- `@babel/traverse`: Traverse AST for analysis
- `glob`: Find test files and coverage reports
- `minimatch`: Pattern matching for exclude patterns
- `chalk`: Colored console output for user communication
- `ajv`: JSON schema validation for configuration

### Development Dependencies

```json
{
  "devDependencies": {
    "jest": "^29.7.0",
    "@types/jest": "^29.5.0",
    "eslint": "^8.50.0",
    "prettier": "^3.0.0",
    "@types/babel__parser": "^7.1.0",
    "@types/babel__traverse": "^7.20.0"
  }
}
```

### Peer Dependencies

The plugin should work with any version of:
- Jest (≥27.0.0)
- Vitest (≥0.30.0)
- Mocha (≥10.0.0)

Note: These are not direct dependencies, as they're part of the user's project.

### Claude Code API Requirements

The plugin requires Claude Code to provide:
- Post-tool-use hook registration
- Access to tool execution results (command, stdout, stderr, exitCode)
- File system access (read/write)
- Ability to execute commands (to re-run tests)

**Minimum Claude Code Version**: TBD (check Claude Code plugin API documentation)

---

## Error Handling Strategy

### Error Categories

1. **Configuration Errors**
   - Invalid JSON
   - Missing required fields
   - Invalid threshold values

   **Handling**: Log error, use defaults, notify user

2. **File System Errors**
   - File not found
   - Permission denied
   - Disk full

   **Handling**: Log error, skip operation, notify user, cleanup

3. **Parser Errors**
   - Malformed test output
   - Unexpected format
   - Missing expected data

   **Handling**: Log warning, use best-effort parsing, fall back to generic parser

4. **Fix Application Errors**
   - Syntax error in generated code
   - File locked
   - Backup failed

   **Handling**: Rollback changes, log error, mark attempt as failed

5. **Test Execution Errors**
   - Test runner not found
   - Test runner crashed
   - Timeout

   **Handling**: Log error, skip fix cycle, notify user

6. **State Persistence Errors**
   - State file corrupted
   - Cannot write state

   **Handling**: Initialize fresh state, log warning

7. **Quality Analysis Errors**
   - Coverage tool not found
   - Coverage report corrupted
   - Analysis timeout

   **Handling**: Skip that dimension, note in report, continue

### Error Handling Principles

1. **Graceful Degradation**: Plugin should never crash Claude Code
2. **User Communication**: Always inform user of errors
3. **Logging**: Log all errors with context
4. **Recovery**: Attempt to recover and continue when possible
5. **Cleanup**: Always cleanup resources (files, state)
6. **Fail-Safe**: Default to safe operations (don't delete code)

### Error Handling Implementation

```javascript
class ErrorHandler {
  static async handle(error, context) {
    // Log error with context
    logger.error(`Error in ${context.operation}:`, {
      message: error.message,
      stack: error.stack,
      context
    });

    // Categorize error
    const category = this.categorize(error);

    // Apply category-specific handling
    switch (category) {
      case 'configuration':
        return this.handleConfigError(error, context);
      case 'filesystem':
        return this.handleFileSystemError(error, context);
      case 'parser':
        return this.handleParserError(error, context);
      // ...
    }
  }

  static async handleFileSystemError(error, context) {
    // Attempt recovery
    if (error.code === 'ENOENT' && context.operation === 'backup') {
      logger.warn('Cannot backup file - does not exist, continuing without backup');
      return { recovered: true, action: 'skip-backup' };
    }

    // Cannot recover
    return { recovered: false, action: 'abort-operation' };
  }
}

// Usage
try {
  await applyFix(testFile, fix);
} catch (error) {
  const result = await ErrorHandler.handle(error, {
    operation: 'apply-fix',
    file: testFile,
    fix: fix.type
  });

  if (!result.recovered) {
    // Abort and notify user
    await notifyUser(`Failed to apply fix: ${error.message}`);
    return;
  }
}
```

---

## Success Criteria & Metrics

### Functional Success Criteria

1. **Test Detection**: ≥95% of test commands correctly detected
2. **Parser Accuracy**: ≥98% of test failures correctly parsed
3. **Fix Success Rate**: ≥70% of fixable tests fixed within 3 attempts
4. **No Regressions**: 0% of fixes break other tests
5. **Problematic Detection Accuracy**: ≥80% of flagged tests are genuinely problematic
6. **Report Completeness**: 100% of reports include all required sections
7. **Configuration Validation**: 100% of invalid configs rejected

### Performance Metrics

1. **Small Test Suites** (<100 tests):
   - Detection: <100ms
   - Parsing: <200ms
   - Fix attempt: <5s per test
   - Quality analysis: <10s
   - Report generation: <1s

2. **Medium Test Suites** (100-500 tests):
   - Detection: <200ms
   - Parsing: <500ms
   - Fix attempt: <5s per test
   - Quality analysis: <30s
   - Report generation: <5s

3. **Large Test Suites** (500+ tests):
   - Detection: <500ms
   - Parsing: <1s
   - Fix attempt: <5s per test
   - Quality analysis: <60s
   - Report generation: <10s

### Quality Metrics (for plugin code itself)

1. **Test Coverage**: ≥90% line coverage
2. **Code Quality**: ESLint passing with 0 errors
3. **Documentation**: All public functions documented
4. **Dependencies**: ≤10 production dependencies
5. **Bundle Size**: <2MB total

### User Experience Metrics

1. **Error Messages**: 100% of errors have helpful messages
2. **Configuration Clarity**: User can configure without reading source code
3. **Report Actionability**: ≥80% of recommendations are actionable
4. **Performance Perception**: Users perceive plugin as "fast" (<30s for most operations)

### Validation Methods

1. **Automated Tests**: Run full test suite on every commit
2. **Manual Testing**: Follow manual testing checklist before release
3. **Dogfooding**: Use plugin on its own test suite
4. **Beta Testing**: Deploy to limited users before full release
5. **Performance Benchmarking**: Automated benchmarks on sample projects

---

## Appendix A: Example Fix Scenarios

### Scenario 1: Simple Assertion Mismatch

**Failing Test**:
```javascript
test('should format date', () => {
  const result = formatDate(new Date('2024-01-15'));
  expect(result).toBe('2024-01-15');
});
```

**Error**:
```
Expected: "2024-01-15"
Received: "01/15/2024"
```

**Fix Applied (Attempt 1)**:
```javascript
test('should format date', () => {
  const result = formatDate(new Date('2024-01-15'));
  expect(result).toBe('01/15/2024'); // Updated
});
```

**Result**: Fixed ✓

---

### Scenario 2: Missing Await

**Failing Test**:
```javascript
test('should fetch user data', () => {
  const data = fetchUserData(123);
  expect(data.name).toBe('John');
});
```

**Error**:
```
TypeError: Cannot read property 'name' of Promise
```

**Fix Applied (Attempt 1)**:
```javascript
test('should fetch user data', async () => {
  const data = await fetchUserData(123);
  expect(data.name).toBe('John');
});
```

**Result**: Fixed ✓

---

### Scenario 3: Flaky Test

**Failing Test**:
```javascript
test('should process within time limit', () => {
  const start = Date.now();
  processData();
  const duration = Date.now() - start;
  expect(duration).toBeLessThan(100);
});
```

**Error**: Sometimes passes, sometimes fails

**Attempt 1**: Try to optimize `processData()` - Fails
**Attempt 2**: Deep analysis detects timing dependency - Categorized as "flaky"
**Attempt 3**: Flagged for removal

**Removal Justification**:
- **Category**: Flaky
- **Evidence**: Passed 2/5 runs, tests timing instead of behavior
- **Recommendation**: Remove - timing tests are environment-dependent
- **Impact**: No functional coverage lost

**Result**: Flagged for removal ⚠

---

### Scenario 4: Tests Implementation Details

**Failing Test**:
```javascript
test('should set internal state correctly', () => {
  const obj = new MyClass();
  obj._doInternalSetup();
  expect(obj._internalState).toBe('initialized');
});
```

**Attempt 1**: Try to fix internal state value - Fails
**Attempt 2**: Detects testing of private method (`_doInternalSetup`) - Categorized as "implementation details"
**Attempt 3**: Flagged for removal

**Removal Justification**:
- **Category**: Tests Implementation Details
- **Evidence**: Tests private method `_doInternalSetup` and private property `_internalState`
- **Recommendation**: Remove or rewrite to test public behavior
- **Impact**: Coverage of internal state lost, but public API still tested elsewhere

**Result**: Flagged for removal ⚠

---

## Appendix B: Sample Report Output

```markdown
# Test Quality Report

**Generated**: 2024-01-15 14:30:22
**Test Suite**: my-awesome-project
**Total Tests**: 247
**Pass Rate**: 100% ✓

---

## Executive Summary

The test suite demonstrates good overall quality with strong coverage and performance. While all tests are now passing, 3 tests were flagged as potentially problematic and recommended for review. The main areas for improvement are edge case coverage and test independence.

**Overall Grade**: B+

---

## Fix Summary

### Tests Fixed
- ✓ `src/utils.test.js::should format date` - Updated expected value from "2024-01-15" to "01/15/2024"
- ✓ `src/api.test.js::should fetch user data` - Added missing await keyword
- ✓ `src/auth.test.js::should validate token` - Fixed mock return value

**Total Fixed**: 3 tests in 5 attempts

---

## Tests Recommended for Removal

### src/performance.test.js::should process within time limit

**Reason Category**: Flaky

**Details**:
This test measures processing time and expects completion within 100ms. The test is timing-dependent and fails inconsistently based on system load.

**Evidence**:
- Failed 3 consecutive fix attempts
- Passed 2/5 runs in flakiness detection
- Contains timing-dependent code: `Date.now()`
- Execution time varies: 85ms-145ms across runs

**Recommendation**:
Remove - timing tests are environment-dependent and don't test functional behavior

**Impact if Removed**:
No functional coverage lost. Performance can be monitored through benchmarks instead of tests.

---

## Quality Analysis

### 1. Code Coverage
**Grade**: B

| Metric | Percentage | Status |
|--------|-----------|--------|
| Lines | 87% | ✓ |
| Branches | 82% | ✓ |
| Functions | 91% | ✓ |
| Statements | 86% | ✓ |

**Low Coverage Files**:
- `src/error-handler.js` - 65% coverage - Missing error case tests
- `src/validators.js` - 72% coverage - Edge cases not tested

**Recommendations**:
- Add tests for error scenarios in `error-handler.js`
- Test boundary values in `validators.js` (min/max/zero/negative)

---

### 2. Test Independence/Isolation
**Grade**: C

**Status**: Fair

**Issues Found**:
- 5 tests modify global state without proper cleanup
- `auth.test.js` tests have order dependencies
- Shared mock configuration in `beforeAll` instead of `beforeEach`

**Recommendations**:
- Move shared setup from `beforeAll` to `beforeEach` in `auth.test.js`
- Add `afterEach` cleanup for global state modifications
- Run tests with `--random` flag to verify independence

---

### 3. Assertion Quality
**Grade**: A

**Assertion Distribution**:
- Specific assertions: 89%
- Generic assertions: 11%
- Weak assertions: 3%

**Weak Assertions Identified**:
- `user.test.js::should create user` - Uses `toBeDefined()` instead of checking specific properties
- `api.test.js::should return data` - Uses `toBeTruthy()` instead of `toEqual(expectedData)`

**Recommendations**:
- Replace `toBeDefined()` with `toMatchObject({ id: expect.any(Number), ... })` in user creation test
- Replace `toBeTruthy()` with specific data assertions

---

### 4. Edge Case Coverage
**Grade**: C

**Coverage Assessment**: Fair

**Well-Covered Areas**:
- Input validation has comprehensive boundary tests
- Error handling covers most error types

**Missing Edge Cases**:
- `formatDate` - Missing tests for invalid date strings, null, undefined
- `calculateTotal` - No tests for negative numbers, zero, very large numbers
- `parseJSON` - Missing tests for malformed JSON, empty string

**Recommendations**:
```javascript
// Add these test cases:
test('formatDate should handle null', () => {
  expect(formatDate(null)).toBe('');
});

test('calculateTotal should handle negative numbers', () => {
  expect(calculateTotal([-10, -20])).toBe(-30);
});

test('parseJSON should handle malformed JSON', () => {
  expect(() => parseJSON('{invalid')).toThrow();
});
```

---

### 5. Test Maintainability
**Grade**: B

**Metrics**:
- Average test length: 28 lines
- Tests >50 lines: 3
- Duplicate test code: Low

**Strengths**:
- Well-organized with clear `describe` blocks
- Descriptive test names following "should..." convention
- Good use of test helpers

**Areas for Improvement**:
- 3 tests exceed 50 lines - consider breaking into smaller tests
- Some test data could be extracted to constants
- `api.test.js` has duplicate mock setup - extract to helper

**Recommendations**:
- Extract common mock setup in `api.test.js` to `setupMockAPI()` helper
- Break down long tests in `integration.test.js` into smaller, focused tests
- Move magic numbers to named constants (e.g., `TIMEOUT_MS = 5000`)

---

### 6. Performance
**Grade**: A

**Metrics**:
- Total suite time: 4.2s
- Average test time: 17ms
- Slowest test: 125ms

**Slow Tests** (>1000ms):
None ✓

**Optimization Opportunities**:
- Consider parallelizing test files for even faster execution
- Some integration tests could use faster in-memory mocks instead of real database

---

## Action Items

### High Priority
1. Fix test independence issues in `auth.test.js` - move setup to `beforeEach`
2. Add error case tests to `error-handler.js` to improve coverage
3. Review and decide on 3 tests flagged for potential removal

### Medium Priority
1. Add missing edge case tests for `formatDate`, `calculateTotal`, `parseJSON`
2. Improve weak assertions in `user.test.js` and `api.test.js`
3. Extract duplicate mock setup in `api.test.js` to helper function

### Low Priority
1. Break down 3 long tests (>50 lines) into smaller, focused tests
2. Consider parallel test execution for faster CI builds
3. Add boundary value tests to `validators.js`

---

## Conclusion

Your test suite is in good shape with a B+ overall grade. All tests are now passing after fixing 3 tests automatically. The main strengths are assertion quality and performance. Focus on improving test independence and edge case coverage to achieve an A grade.

**Next Steps**:
1. Review the 3 tests recommended for removal and decide whether to remove or refactor them
2. Address high-priority action items, especially test independence issues
3. Gradually add missing edge case tests
4. Re-run quality analysis after improvements

---

*This report was generated by Test Quality Enforcer v1.0.0*
```

---

## Appendix C: Configuration Examples

### Minimal Configuration

```json
{
  "enabled": true
}
```

### Standard Configuration

```json
{
  "enabled": true,
  "maxAttemptsPerTest": 3,
  "coverageThresholds": {
    "lines": 80,
    "branches": 80,
    "functions": 80,
    "statements": 80
  },
  "autoFix": true
}
```

### Strict Configuration (High Standards)

```json
{
  "enabled": true,
  "maxAttemptsPerTest": 3,
  "coverageThresholds": {
    "lines": 90,
    "branches": 85,
    "functions": 90,
    "statements": 90
  },
  "performanceThresholds": {
    "maxSuiteTime": 15000,
    "maxTestTime": 500,
    "avgTestTime": 100
  },
  "excludePatterns": [
    "**/*.integration.test.js",
    "**/*.e2e.test.js",
    "**/*.perf.test.js"
  ],
  "reportPath": "./test-reports",
  "autoFix": true,
  "verboseLogging": true
}
```

### Permissive Configuration (Legacy Projects)

```json
{
  "enabled": true,
  "maxAttemptsPerTest": 5,
  "coverageThresholds": {
    "lines": 60,
    "branches": 60,
    "functions": 60,
    "statements": 60
  },
  "performanceThresholds": {
    "maxSuiteTime": 60000,
    "maxTestTime": 2000,
    "avgTestTime": 500
  },
  "autoFix": true,
  "verboseLogging": false
}
```

---

## Conclusion

This implementation plan provides a comprehensive roadmap for building the Test Quality Enforcer plugin. The plan is organized into 8 phases spanning approximately 8 weeks, with clear tasks, deliverables, and success criteria for each phase.

**Key Success Factors**:
1. **Incremental Development**: Each phase builds on previous phases
2. **Test-Driven**: Comprehensive testing strategy ensures quality
3. **Clear Architecture**: Well-defined components with single responsibilities
4. **Error Handling**: Robust error handling prevents plugin crashes
5. **User Focus**: Clear communication and actionable recommendations

**Next Steps**:
1. Review and approve this implementation plan
2. Set up development environment (Phase 0)
3. Begin Phase 1 implementation
4. Regular check-ins to track progress
5. Adjust plan as needed based on learnings

The plugin will provide significant value by automating test fixing, identifying problematic tests, and providing actionable quality insights to improve JavaScript test suites.

---

**Document Version**: 1.0
**Last Updated**: 2025-10-18
**Author**: Implementation Planning System
**Status**: Ready for Development
