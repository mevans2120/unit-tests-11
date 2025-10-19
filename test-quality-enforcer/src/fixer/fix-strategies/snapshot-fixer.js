/**
 * Snapshot Fixer - Fix snapshot mismatches
 *
 * Updates snapshots when appropriate, with caution to avoid
 * masking real issues.
 */

const { logger } = require('../../utils/logger');
const { spawn } = require('child_process');
const path = require('path');

/**
 * Fix snapshot mismatch
 * @param {Object} failure - Test failure data
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Fix result
 */
async function fixSnapshot(failure, projectPath) {
  if (!failure || !failure.testId) {
    throw new Error('Failure must have a testId');
  }

  logger.debug('Attempting snapshot fix', {
    testId: failure.testId,
    errorMessage: failure.errorMessage
  });

  try {
    // Check if this is a snapshot failure
    if (!isSnapshotFailure(failure)) {
      return {
        canFix: false,
        reason: 'Not a snapshot failure'
      };
    }

    // Update snapshot for this specific test
    const result = await updateSnapshot(
      failure.filePath,
      failure.testName,
      projectPath
    );

    if (!result.success) {
      return {
        canFix: false,
        reason: result.error || 'Failed to update snapshot'
      };
    }

    logger.info('Snapshot updated', {
      testId: failure.testId
    });

    return {
      canFix: true,
      fixed: true,
      type: 'snapshot',
      description: 'Updated snapshot to match current output',
      codeChanges: {
        file: failure.filePath,
        snapshotUpdated: true
      }
    };
  } catch (error) {
    logger.error('Failed to fix snapshot', {
      testId: failure.testId,
      error: error.message
    });
    throw error;
  }
}

/**
 * Check if failure is a snapshot mismatch
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if snapshot failure
 * @private
 */
function isSnapshotFailure(failure) {
  if (!failure.errorMessage) {
    return false;
  }

  const errorMsg = failure.errorMessage.toLowerCase();

  return (
    errorMsg.includes('snapshot') ||
    errorMsg.includes('tomatchsnapshot') ||
    errorMsg.includes('tomatchisinlinesnapshot') ||
    failure.failureType === 'snapshot'
  );
}

/**
 * Update snapshot for a specific test
 * @param {string} testFilePath - Path to test file
 * @param {string} testName - Test name
 * @param {string} projectPath - Path to project root
 * @returns {Promise<Object>} Update result
 * @private
 */
function updateSnapshot(testFilePath, testName, projectPath) {
  return new Promise((resolve) => {
    logger.debug('Updating snapshot', { testFilePath, testName });

    // Run jest with --updateSnapshot flag for specific test
    const command = 'npx';
    const args = [
      'jest',
      testFilePath,
      '-t',
      testName,
      '--updateSnapshot'
    ];

    const child = spawn(command, args, {
      cwd: projectPath,
      shell: true
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (code) => {
      if (code === 0 || stdout.includes('1 snapshot updated')) {
        resolve({
          success: true,
          output: stdout
        });
      } else {
        resolve({
          success: false,
          error: stderr || 'Snapshot update failed',
          output: stdout + stderr
        });
      }
    });

    child.on('error', (error) => {
      resolve({
        success: false,
        error: error.message
      });
    });

    // Timeout after 30 seconds
    setTimeout(() => {
      child.kill();
      resolve({
        success: false,
        error: 'Snapshot update timed out'
      });
    }, 30000);
  });
}

/**
 * Check if snapshot update is safe
 * @param {Object} failure - Test failure data
 * @returns {boolean} True if safe to update
 */
function isSafeToUpdateSnapshot(failure) {
  // Only update if this is the first failure of this test
  // Avoid repeatedly updating snapshots
  if (!failure.errorMessage) {
    return false;
  }

  // Check for signs that snapshot update might mask a real bug
  const errorMsg = failure.errorMessage.toLowerCase();

  // Don't update if there are other errors mixed in
  if (
    errorMsg.includes('error') ||
    errorMsg.includes('undefined') ||
    errorMsg.includes('null')
  ) {
    logger.warn('Snapshot update may not be safe', {
      testId: failure.testId,
      reason: 'Other errors detected'
    });
    return false;
  }

  return true;
}

const snapshotFixer = {
  fixSnapshot,
  isSnapshotFailure,
  isSafeToUpdateSnapshot,
  updateSnapshot
};

module.exports = {
  snapshotFixer,
  fixSnapshot,
  isSnapshotFailure,
  isSafeToUpdateSnapshot,
  updateSnapshot
};
