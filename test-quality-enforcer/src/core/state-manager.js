/**
 * State Manager - Manage and persist plugin state across runs
 *
 * Handles state persistence for tracking test fix attempts, problematic tests,
 * and session information. State is saved to .claudecode/test-quality-enforcer-state.json
 */

const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { readJsonFile, writeJsonFile, fileExists } = require('../utils/file-utils');
const { getCurrentTimestamp } = require('../utils/timestamp-utils');
const { validateTestId, validateTimestamp } = require('../utils/validation');
const { logger } = require('../utils/logger');

// State file path relative to project root
const STATE_FILENAME = '.claudecode/test-quality-enforcer-state.json';

// State version for compatibility tracking
const STATE_VERSION = '1.0.0';

class StateManager {
  /**
   * Creates a new StateManager instance
   */
  constructor() {
    this.state = null;
    this.statePath = null;
  }

  /**
   * Initialize a new state object
   * @returns {Object} New state object
   * @private
   */
  _createInitialState() {
    return {
      version: STATE_VERSION,
      sessionId: uuidv4(),
      startTime: getCurrentTimestamp(),
      totalTestRuns: 0,
      testAttempts: {},
      problematicTests: []
    };
  }

  /**
   * Validate state structure
   * @param {Object} state - State object to validate
   * @returns {boolean} True if valid
   * @throws {Error} If validation fails
   * @private
   */
  _validateState(state) {
    if (!state || typeof state !== 'object') {
      throw new Error('State must be an object');
    }

    if (!state.version || typeof state.version !== 'string') {
      throw new Error('State must have a version string');
    }

    if (!state.sessionId || typeof state.sessionId !== 'string') {
      throw new Error('State must have a sessionId string');
    }

    if (!state.startTime) {
      throw new Error('State must have a startTime');
    }

    validateTimestamp(state.startTime, 'state.startTime');

    if (typeof state.totalTestRuns !== 'number' || state.totalTestRuns < 0) {
      throw new Error('State.totalTestRuns must be a non-negative number');
    }

    if (!state.testAttempts || typeof state.testAttempts !== 'object') {
      throw new Error('State.testAttempts must be an object');
    }

    if (!Array.isArray(state.problematicTests)) {
      throw new Error('State.problematicTests must be an array');
    }

    return true;
  }

  /**
   * Load state from file or initialize new state
   * @param {string} projectPath - Path to project root directory
   * @returns {Promise<Object>} Loaded or initialized state
   */
  async loadState(projectPath) {
    try {
      this.statePath = path.join(projectPath, STATE_FILENAME);
      logger.debug('Loading state', { path: this.statePath });

      const exists = await fileExists(this.statePath);

      if (exists) {
        try {
          const loadedState = await readJsonFile(this.statePath);
          this._validateState(loadedState);
          this.state = loadedState;
          logger.info('State loaded successfully', {
            sessionId: this.state.sessionId,
            testAttempts: Object.keys(this.state.testAttempts).length
          });
        } catch (error) {
          logger.warn('Failed to load or validate state, initializing new state', {
            error: error.message
          });
          this.state = this._createInitialState();
          await this.saveState();
        }
      } else {
        logger.info('No existing state found, initializing new state');
        this.state = this._createInitialState();
        await this.saveState();
      }

      return { ...this.state };
    } catch (error) {
      logger.error('Failed to load state', { error: error.message });
      throw error;
    }
  }

  /**
   * Save current state to file
   * @returns {Promise<void>}
   */
  async saveState() {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    if (!this.statePath) {
      throw new Error('State path not set. Call loadState() first.');
    }

    try {
      await writeJsonFile(this.statePath, this.state);
      logger.debug('State saved successfully', { path: this.statePath });
    } catch (error) {
      logger.error('Failed to save state', { error: error.message });
      throw new Error(`Failed to save state: ${error.message}`);
    }
  }

  /**
   * Get current state (returns copy to prevent mutations)
   * @returns {Object} Current state
   */
  getState() {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }
    return JSON.parse(JSON.stringify(this.state));
  }

  /**
   * Initialize state (or reset to initial state)
   * @returns {Promise<Object>} Initialized state
   */
  async initializeState() {
    this.state = this._createInitialState();
    await this.saveState();
    logger.info('State initialized', { sessionId: this.state.sessionId });
    return { ...this.state };
  }

  /**
   * Get test attempt count for a specific test
   * @param {string} testId - Test identifier
   * @returns {number} Number of attempts (0 if no attempts)
   */
  getTestAttemptCount(testId) {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    validateTestId(testId, 'testId');

    return this.state.testAttempts[testId]?.attempts || 0;
  }

  /**
   * Get test attempt data for a specific test
   * @param {string} testId - Test identifier
   * @returns {Object|null} Test attempt data or null if no attempts
   */
  getTestAttemptData(testId) {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    validateTestId(testId, 'testId');

    return this.state.testAttempts[testId] || null;
  }

  /**
   * Add a fix attempt for a test
   * @param {string} testId - Test identifier
   * @param {Object} attempt - Fix attempt data
   * @returns {Promise<void>}
   */
  async addFixAttempt(testId, attempt) {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    validateTestId(testId, 'testId');

    // Initialize test attempt record if it doesn't exist
    if (!this.state.testAttempts[testId]) {
      this.state.testAttempts[testId] = {
        attempts: 0,
        lastError: null,
        fixHistory: [],
        status: 'fixing',
        firstAttemptTime: getCurrentTimestamp(),
        lastAttemptTime: null
      };
    }

    const testAttempt = this.state.testAttempts[testId];
    testAttempt.attempts += 1;
    testAttempt.lastAttemptTime = getCurrentTimestamp();
    testAttempt.lastError = attempt.errorMessage || testAttempt.lastError;

    // Add to fix history
    testAttempt.fixHistory.push({
      attempt: testAttempt.attempts,
      type: attempt.type,
      description: attempt.description,
      success: attempt.success || false,
      timestamp: getCurrentTimestamp(),
      duration: attempt.duration || 0
    });

    logger.debug('Fix attempt added', { testId, attemptNumber: testAttempt.attempts });

    await this.saveState();
  }

  /**
   * Mark a test as fixed
   * @param {string} testId - Test identifier
   * @returns {Promise<void>}
   */
  async markTestFixed(testId) {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    validateTestId(testId, 'testId');

    if (this.state.testAttempts[testId]) {
      this.state.testAttempts[testId].status = 'fixed';
      logger.info('Test marked as fixed', { testId });
      await this.saveState();
    }
  }

  /**
   * Mark a test as problematic and add to removal recommendations
   * @param {string} testId - Test identifier
   * @param {Object} justification - Justification for marking as problematic
   * @returns {Promise<void>}
   */
  async markTestProblematic(testId, justification) {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    validateTestId(testId, 'testId');

    if (this.state.testAttempts[testId]) {
      this.state.testAttempts[testId].status = 'problematic';
    }

    // Check if already in problematic tests
    const existingIndex = this.state.problematicTests.findIndex(
      (test) => test.testId === testId
    );

    const problematicTest = {
      testId,
      category: justification.category,
      evidence: justification.evidence || [],
      recommendation: justification.recommendation,
      impact: justification.impact || 'low',
      timestamp: getCurrentTimestamp()
    };

    if (existingIndex >= 0) {
      this.state.problematicTests[existingIndex] = problematicTest;
    } else {
      this.state.problematicTests.push(problematicTest);
    }

    logger.info('Test marked as problematic', {
      testId,
      category: justification.category
    });

    await this.saveState();
  }

  /**
   * Increment total test run count
   * @returns {Promise<number>} New total count
   */
  async incrementTestRunCount() {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    this.state.totalTestRuns += 1;
    await this.saveState();
    return this.state.totalTestRuns;
  }

  /**
   * Get all problematic tests
   * @returns {Array} Array of problematic tests
   */
  getProblematicTests() {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    return [...this.state.problematicTests];
  }

  /**
   * Clear all state data (reset to initial state)
   * @returns {Promise<Object>} New initialized state
   */
  async clearState() {
    await this.initializeState();
    logger.info('State cleared and reset');
    return { ...this.state };
  }

  /**
   * Get session information
   * @returns {Object} Session info (id, start time, total runs)
   */
  getSessionInfo() {
    if (!this.state) {
      throw new Error('State not initialized. Call loadState() first.');
    }

    return {
      sessionId: this.state.sessionId,
      startTime: this.state.startTime,
      totalTestRuns: this.state.totalTestRuns
    };
  }
}

// Export singleton instance and class
const stateManager = new StateManager();

module.exports = {
  StateManager,
  stateManager
};
