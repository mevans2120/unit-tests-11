/**
 * Phase 3 Integration Example
 *
 * Demonstrates the complete 3-tier fix attempt workflow
 */

const { fixOrchestrator } = require('../src/fixer/fix-orchestrator');
const { stateManager } = require('../src/core/state-manager');
const { logger } = require('../src/utils/logger');

/**
 * Example: Fix a failing assertion test
 */
async function exampleFixAssertionFailure() {
  console.log('\n=== Example 1: Fix Assertion Failure ===\n');

  const failure = {
    testId: 'math.test.js::should add two numbers',
    filePath: '/project/src/math.test.js',
    testName: 'should add two numbers',
    errorMessage: 'expect(received).toBe(expected)\n\nExpected: 5\nReceived: 4',
    expected: 5,
    actual: 4,
    failureType: 'assertion',
    stackTrace: 'at Object.<anonymous> (math.test.js:12:20)'
  };

  try {
    const result = await fixOrchestrator.fixSingleTest(
      failure,
      '/project',
      { maxAttemptsPerTest: 3 }
    );

    console.log('Fix Result:', result);
    console.log('Status:', result.status);
    console.log('Attempt:', result.attempt);

    if (result.status === 'fixed') {
      console.log('Description:', result.fixDescription);
      console.log('✅ Test fixed successfully!');
    } else if (result.status === 'problematic') {
      console.log('Category:', result.justification.category);
      console.log('Evidence:', result.justification.evidence);
      console.log('⚠️  Test flagged as problematic');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

/**
 * Example: Fix multiple failing tests
 */
async function exampleFixMultipleTests() {
  console.log('\n=== Example 2: Fix Multiple Tests ===\n');

  const failures = [
    {
      testId: 'utils.test.js::should process null input',
      filePath: '/project/src/utils.test.js',
      testName: 'should process null input',
      errorMessage: 'expect(received).toBe(expected)\n\nExpected: "default"\nReceived: null',
      expected: 'default',
      actual: null,
      failureType: 'assertion'
    },
    {
      testId: 'api.test.js::should fetch user data',
      filePath: '/project/src/api.test.js',
      testName: 'should fetch user data',
      errorMessage: 'Cannot read property "name" of undefined',
      failureType: 'async'
    },
    {
      testId: 'render.test.js::should render correctly',
      filePath: '/project/src/render.test.js',
      testName: 'should render correctly',
      errorMessage: 'Snapshot mismatch',
      failureType: 'snapshot'
    }
  ];

  try {
    const results = await fixOrchestrator.fixAllFailingTests(
      failures,
      '/project',
      { maxAttemptsPerTest: 3 }
    );

    console.log(`Total tests processed: ${failures.length}`);
    console.log(`Fixed: ${results.fixed.length}`);
    console.log(`Problematic: ${results.problematic.length}`);
    console.log(`In Progress: ${results.inProgress.length}`);
    console.log(`Errors: ${results.errors.length}`);

    if (results.fixed.length > 0) {
      console.log('\n✅ Fixed Tests:');
      results.fixed.forEach((test) => {
        console.log(`  - ${test.testId} (Attempt ${test.attempt})`);
        console.log(`    ${test.fixDescription}`);
      });
    }

    if (results.problematic.length > 0) {
      console.log('\n⚠️  Problematic Tests:');
      results.problematic.forEach((test) => {
        console.log(`  - ${test.testId}`);
        console.log(`    Category: ${test.justification.category}`);
        console.log(`    Recommendation: ${test.justification.recommendation}`);
      });
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

/**
 * Example: View fix summary from state
 */
async function exampleViewFixSummary() {
  console.log('\n=== Example 3: View Fix Summary ===\n');

  try {
    const summary = fixOrchestrator.getFixSummary();

    console.log('Fix Summary:');
    console.log(`  Total tests: ${summary.total}`);
    console.log(`  Fixed: ${summary.fixed}`);
    console.log(`  Problematic: ${summary.problematic}`);
    console.log(`  In Progress: ${summary.inProgress}`);

    console.log('\nFixed by attempt:');
    console.log(`  Attempt 1: ${summary.byAttempt[1]}`);
    console.log(`  Attempt 2: ${summary.byAttempt[2]}`);
    console.log(`  Attempt 3: ${summary.byAttempt[3]}`);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

/**
 * Example: View problematic tests from state
 */
async function exampleViewProblematicTests() {
  console.log('\n=== Example 4: View Problematic Tests ===\n');

  try {
    await stateManager.loadState(process.cwd());
    const problematicTests = stateManager.getProblematicTests();

    if (problematicTests.length === 0) {
      console.log('No problematic tests found.');
      return;
    }

    console.log(`Found ${problematicTests.length} problematic test(s):\n`);

    problematicTests.forEach((test, index) => {
      console.log(`${index + 1}. ${test.testId}`);
      console.log(`   Category: ${test.category}`);
      console.log(`   Recommendation: ${test.recommendation}`);
      console.log(`   Impact: ${test.impact}`);
      console.log(`   Evidence:`);
      test.evidence.forEach((e) => {
        console.log(`     - ${e}`);
      });
      console.log('');
    });
  } catch (error) {
    console.error('Error:', error.message);
  }
}

// Main execution
async function main() {
  console.log('Phase 3 Integration Examples');
  console.log('==============================');

  // Note: These examples are for demonstration only
  // They would need actual test files and a project setup to run

  console.log('\n⚠️  These are demonstration examples.');
  console.log('To run actual fixes, you need:');
  console.log('  1. A project with failing tests');
  console.log('  2. Test files to fix');
  console.log('  3. Proper project path configuration');

  console.log('\nExample Workflow:');
  console.log('  1. Detect test failures (Phase 2)');
  console.log('  2. Pass failures to fix orchestrator');
  console.log('  3. Attempt 1: Direct fixes applied');
  console.log('  4. Attempt 2: Deep analysis if still failing');
  console.log('  5. Attempt 3: Flag as problematic with justification');
  console.log('  6. Update state with results');
  console.log('  7. Generate report (Phase 5)');
}

// Export for use in other modules
module.exports = {
  exampleFixAssertionFailure,
  exampleFixMultipleTests,
  exampleViewFixSummary,
  exampleViewProblematicTests
};

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}
