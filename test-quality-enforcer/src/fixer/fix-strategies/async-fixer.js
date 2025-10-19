/**
 * Async Fixer - Fix async/await issues in tests
 *
 * Detects missing await keywords and fixes promise handling issues.
 */

const { logger } = require('../../utils/logger');
const { readFile, writeFile, backupFile } = require('../../utils/file-utils');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

/**
 * Fix async/await issues in a test
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 */
async function fixAsync(failure, projectPath) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.debug('Attempting async fix', {
    testId: failure.testId,
    errorMessage: failure.errorMessage
  });

  try {
    // Check if this is an async issue
    if (!isAsyncIssue(failure)) {
      return {
        canFix: false,
        reason: 'Not an async-related failure'
      };
    }

    // Backup the test file
    const backupPath = await backupFile(failure.filePath);

    // Read test file
    const testCode = await readFile(failure.filePath);

    // Parse and find missing awaits
    const fixes = findMissingAwaits(testCode, failure.testName);

    if (fixes.length === 0) {
      logger.debug('No missing awaits found');
      return {
        canFix: false,
        reason: 'Could not identify missing await keywords'
      };
    }

    // Apply fixes
    const fixedCode = applyAsyncFixes(testCode, fixes);

    if (fixedCode === testCode) {
      return {
        canFix: false,
        reason: 'No changes made'
      };
    }

    // Write fixed code
    await writeFile(failure.filePath, fixedCode);

    logger.info('Async issues fixed', {
      testId: failure.testId,
      fixCount: fixes.length
    });

    return {
      canFix: true,
      fixed: true,
      type: 'async',
      description: `Added ${fixes.length} missing await keyword${fixes.length > 1 ? 's' : ''}`,
      codeChanges: {
        file: failure.filePath,
        oldCode: testCode,
        newCode: fixedCode,
        backupPath,
        linesChanged: fixes.map((f) => f.line)
      }
    };
  } catch (error) {
    logger.error('Failed to fix async issues', {
      testId: failure.testId,
      error: error.message
    });
    throw error;
  }
}

/**
 * Check if failure is async-related
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if async issue
 * @private
 */
function isAsyncIssue(failure) {
  if (!failure.errorMessage) {
    return false;
  }

  const errorMsg = failure.errorMessage.toLowerCase();

  return (
    errorMsg.includes('promise') ||
    errorMsg.includes('async') ||
    errorMsg.includes('await') ||
    errorMsg.includes('timeout') ||
    errorMsg.includes('unhandled') ||
    errorMsg.includes('resolved') ||
    errorMsg.includes('rejected') ||
    failure.failureType === 'timeout' ||
    failure.failureType === 'async'
  );
}

/**
 * Find missing await keywords in test code
 * @param {string} testCode - Test file code
 * @param {string} testName - Test name
 * @returns {Array} Array of fixes to apply
 * @private
 */
function findMissingAwaits(testCode, testName) {
  const fixes = [];

  try {
    const ast = parser.parse(testCode, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript']
    });

    let inTargetTest = false;

    traverse(ast, {
      CallExpression(path) {
        const { node } = path;

        // Check if we're in the target test
        if (
          node.callee.type === 'Identifier' &&
          ['test', 'it'].includes(node.callee.name)
        ) {
          const firstArg = node.arguments[0];
          if (
            firstArg &&
            firstArg.type === 'StringLiteral' &&
            (firstArg.value === testName || firstArg.value.includes(testName))
          ) {
            inTargetTest = true;

            // Check if test function is async
            const testFn = node.arguments[1];
            if (testFn && !testFn.async) {
              // Test function should be async if it has promise calls
              fixes.push({
                type: 'make-async',
                line: node.loc ? node.loc.start.line : null,
                testName
              });
            }
          }
        }

        // Look for promise-returning calls without await
        if (inTargetTest) {
          // Check for common async functions
          if (isPromiseCall(node) && !isAwaited(path)) {
            fixes.push({
              type: 'add-await',
              line: node.loc ? node.loc.start.line : null,
              code: testCode.split('\n')[node.loc.start.line - 1]
            });
          }
        }
      }
    });
  } catch (error) {
    logger.warn('Failed to parse test code for async analysis', {
      error: error.message
    });
  }

  return fixes;
}

/**
 * Check if a call expression returns a promise
 * @param {Object} node - AST node
 * @returns {boolean} True if likely returns a promise
 * @private
 */
function isPromiseCall(node) {
  if (!node.callee) return false;

  // Check for common promise-returning patterns
  const promisePatterns = [
    'fetch',
    'axios',
    'request',
    'query',
    'find',
    'save',
    'update',
    'delete',
    'create',
    'execute',
    'waitFor'
  ];

  // Check function name
  if (node.callee.type === 'Identifier') {
    const name = node.callee.name.toLowerCase();
    return promisePatterns.some((pattern) => name.includes(pattern));
  }

  // Check method name
  if (node.callee.type === 'MemberExpression' && node.callee.property) {
    const name = node.callee.property.name.toLowerCase();
    return promisePatterns.some((pattern) => name.includes(pattern));
  }

  return false;
}

/**
 * Check if expression is awaited
 * @param {Object} path - Babel path
 * @returns {boolean} True if awaited
 * @private
 */
function isAwaited(path) {
  const parent = path.parent;

  // Check if parent is an await expression
  if (parent && parent.type === 'AwaitExpression') {
    return true;
  }

  // Check if in a .then() chain
  if (
    parent &&
    parent.type === 'MemberExpression' &&
    parent.property &&
    parent.property.name === 'then'
  ) {
    return true;
  }

  return false;
}

/**
 * Apply async fixes to test code
 * @param {string} testCode - Test file code
 * @param {Array} fixes - Array of fixes
 * @returns {string} Fixed code
 * @private
 */
function applyAsyncFixes(testCode, fixes) {
  const lines = testCode.split('\n');
  let fixedCode = testCode;

  for (const fix of fixes) {
    if (fix.type === 'make-async') {
      // Make test function async
      fixedCode = makeTestFunctionAsync(fixedCode, fix.testName);
    } else if (fix.type === 'add-await' && fix.line) {
      // Add await keyword
      const lineIndex = fix.line - 1;
      if (lineIndex >= 0 && lineIndex < lines.length) {
        lines[lineIndex] = addAwaitToLine(lines[lineIndex]);
      }
    }
  }

  // If we modified individual lines, rejoin them
  if (fixes.some((f) => f.type === 'add-await')) {
    fixedCode = lines.join('\n');
  }

  return fixedCode;
}

/**
 * Make test function async
 * @param {string} testCode - Test code
 * @param {string} testName - Test name
 * @returns {string} Fixed code
 * @private
 */
function makeTestFunctionAsync(testCode, testName) {
  // Match test/it declaration and add async keyword
  const patterns = [
    new RegExp(`(test\\(['"]${testName}['"],\\s*)\\(`, 'g'),
    new RegExp(`(it\\(['"]${testName}['"],\\s*)\\(`, 'g'),
    new RegExp(`(test\\(['"]${testName}['"],\\s*)function`, 'g'),
    new RegExp(`(it\\(['"]${testName}['"],\\s*)function`, 'g')
  ];

  let fixedCode = testCode;

  for (const pattern of patterns) {
    if (pattern.test(testCode)) {
      fixedCode = testCode.replace(pattern, '$1async (');
      break;
    }
  }

  return fixedCode;
}

/**
 * Add await keyword to a line of code
 * @param {string} line - Line of code
 * @returns {string} Fixed line
 * @private
 */
function addAwaitToLine(line) {
  // Find the start of the expression
  const trimmed = line.trimStart();
  const indent = line.substring(0, line.length - trimmed.length);

  // Check if already has await
  if (trimmed.startsWith('await ')) {
    return line;
  }

  // Add await before const/let/var declarations
  if (trimmed.startsWith('const ') || trimmed.startsWith('let ') || trimmed.startsWith('var ')) {
    const match = trimmed.match(/^(const|let|var)\s+(\w+)\s*=\s*/);
    if (match) {
      return indent + match[0] + 'await ' + trimmed.substring(match[0].length);
    }
  }

  // Add await at the start of expression
  return indent + 'await ' + trimmed;
}

const asyncFixer = {
  fixAsync,
  isAsyncIssue,
  findMissingAwaits,
  isPromiseCall,
  isAwaited,
  applyAsyncFixes,
  makeTestFunctionAsync,
  addAwaitToLine
};

module.exports = {
  asyncFixer,
  fixAsync,
  isAsyncIssue,
  findMissingAwaits,
  isPromiseCall,
  isAwaited,
  applyAsyncFixes,
  makeTestFunctionAsync,
  addAwaitToLine
};
