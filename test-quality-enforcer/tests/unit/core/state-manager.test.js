/**
 * Unit tests for State Manager
 */

const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { StateManager, stateManager } = require('../../../src/core/state-manager');

describe('StateManager', () => {
  let manager;
  let tempDir;

  beforeEach(async () => {
    manager = new StateManager();
    tempDir = path.join(os.tmpdir(), `test-state-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });
  });

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('loadState', () => {
    test('should initialize new state when no state file exists', async () => {
      const state = await manager.loadState(tempDir);

      expect(state).toBeDefined();
      expect(state.version).toBe('1.0.0');
      expect(state.sessionId).toBeDefined();
      expect(state.startTime).toBeDefined();
      expect(state.totalTestRuns).toBe(0);
      expect(state.testAttempts).toEqual({});
      expect(state.problematicTests).toEqual([]);
    });

    test('should load existing state file', async () => {
      const existingState = {
        version: '1.0.0',
        sessionId: 'test-session-id',
        startTime: '2024-01-15T14:30:22Z',
        totalTestRuns: 5,
        testAttempts: {
          'test.js::test1': {
            attempts: 1,
            lastError: 'error',
            fixHistory: [],
            status: 'fixing',
            firstAttemptTime: '2024-01-15T14:30:22Z',
            lastAttemptTime: '2024-01-15T14:30:22Z'
          }
        },
        problematicTests: []
      };

      const stateDir = path.join(tempDir, '.claudecode');
      await fs.mkdir(stateDir, { recursive: true });
      const statePath = path.join(stateDir, 'test-quality-enforcer-state.json');
      await fs.writeFile(statePath, JSON.stringify(existingState));

      const state = await manager.loadState(tempDir);

      expect(state.sessionId).toBe('test-session-id');
      expect(state.totalTestRuns).toBe(5);
    });

    test('should initialize new state if existing state is invalid', async () => {
      const stateDir = path.join(tempDir, '.claudecode');
      await fs.mkdir(stateDir, { recursive: true });
      const statePath = path.join(stateDir, 'test-quality-enforcer-state.json');
      await fs.writeFile(statePath, 'invalid json');

      const state = await manager.loadState(tempDir);

      expect(state.sessionId).toBeDefined();
      expect(state.totalTestRuns).toBe(0);
    });

    test('should save initial state after loading', async () => {
      await manager.loadState(tempDir);

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const savedState = JSON.parse(await fs.readFile(statePath, 'utf8'));

      expect(savedState.version).toBe('1.0.0');
    });
  });

  describe('saveState', () => {
    test('should save state to file', async () => {
      await manager.loadState(tempDir);
      await manager.saveState();

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const exists = await fs.access(statePath).then(() => true).catch(() => false);

      expect(exists).toBe(true);
    });

    test('should throw error if state not initialized', async () => {
      await expect(manager.saveState()).rejects.toThrow('State not initialized');
    });

    test('should persist state changes', async () => {
      await manager.loadState(tempDir);
      await manager.incrementTestRunCount();

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const savedState = JSON.parse(await fs.readFile(statePath, 'utf8'));

      expect(savedState.totalTestRuns).toBe(1);
    });
  });

  describe('getState', () => {
    test('should return state after loading', async () => {
      await manager.loadState(tempDir);
      const state = manager.getState();

      expect(state).toBeDefined();
      expect(state.version).toBe('1.0.0');
    });

    test('should throw error if state not initialized', () => {
      expect(() => manager.getState()).toThrow('State not initialized');
    });

    test('should return deep copy of state', async () => {
      await manager.loadState(tempDir);
      const state1 = manager.getState();
      const state2 = manager.getState();

      state1.totalTestRuns = 999;
      expect(state2.totalTestRuns).toBe(0);
    });
  });

  describe('initializeState', () => {
    test('should create new state', async () => {
      await manager.loadState(tempDir);
      const oldSessionId = manager.getState().sessionId;

      await manager.initializeState();
      const newSessionId = manager.getState().sessionId;

      expect(newSessionId).not.toBe(oldSessionId);
      expect(manager.getState().totalTestRuns).toBe(0);
    });
  });

  describe('getTestAttemptCount', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
    });

    test('should return 0 for test with no attempts', () => {
      const count = manager.getTestAttemptCount('file.js::test1');
      expect(count).toBe(0);
    });

    test('should return attempt count for existing test', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix assertion',
        success: false
      });

      const count = manager.getTestAttemptCount('file.js::test1');
      expect(count).toBe(1);
    });

    test('should throw error for invalid test ID', () => {
      expect(() => manager.getTestAttemptCount('invalid-id'))
        .toThrow('testId must be in format');
    });
  });

  describe('getTestAttemptData', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
    });

    test('should return null for test with no attempts', () => {
      const data = manager.getTestAttemptData('file.js::test1');
      expect(data).toBeNull();
    });

    test('should return attempt data for existing test', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix assertion',
        success: false,
        errorMessage: 'Test error'
      });

      const data = manager.getTestAttemptData('file.js::test1');
      expect(data).toBeDefined();
      expect(data.attempts).toBe(1);
      expect(data.status).toBe('fixing');
    });
  });

  describe('addFixAttempt', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
    });

    test('should add first fix attempt', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix assertion',
        success: false,
        errorMessage: 'Expected true, got false'
      });

      const data = manager.getTestAttemptData('file.js::test1');
      expect(data.attempts).toBe(1);
      expect(data.fixHistory).toHaveLength(1);
      expect(data.fixHistory[0].type).toBe('assertion');
    });

    test('should increment attempts on subsequent fix', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix 1',
        success: false
      });

      await manager.addFixAttempt('file.js::test1', {
        type: 'async',
        description: 'Fix 2',
        success: false
      });

      const data = manager.getTestAttemptData('file.js::test1');
      expect(data.attempts).toBe(2);
      expect(data.fixHistory).toHaveLength(2);
    });

    test('should update lastAttemptTime', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix',
        success: false
      });

      const data = manager.getTestAttemptData('file.js::test1');
      expect(data.lastAttemptTime).toBeDefined();
    });

    test('should save state after adding attempt', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix',
        success: false
      });

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const savedState = JSON.parse(await fs.readFile(statePath, 'utf8'));

      expect(savedState.testAttempts['file.js::test1']).toBeDefined();
    });
  });

  describe('markTestFixed', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix',
        success: true
      });
    });

    test('should mark test as fixed', async () => {
      await manager.markTestFixed('file.js::test1');

      const data = manager.getTestAttemptData('file.js::test1');
      expect(data.status).toBe('fixed');
    });

    test('should save state after marking', async () => {
      await manager.markTestFixed('file.js::test1');

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const savedState = JSON.parse(await fs.readFile(statePath, 'utf8'));

      expect(savedState.testAttempts['file.js::test1'].status).toBe('fixed');
    });
  });

  describe('markTestProblematic', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix',
        success: false
      });
    });

    test('should mark test as problematic', async () => {
      await manager.markTestProblematic('file.js::test1', {
        category: 'flaky',
        evidence: ['Failed 3 times'],
        recommendation: 'Remove test',
        impact: 'low'
      });

      const data = manager.getTestAttemptData('file.js::test1');
      expect(data.status).toBe('problematic');

      const problematic = manager.getProblematicTests();
      expect(problematic).toHaveLength(1);
      expect(problematic[0].testId).toBe('file.js::test1');
      expect(problematic[0].category).toBe('flaky');
    });

    test('should update existing problematic test', async () => {
      await manager.markTestProblematic('file.js::test1', {
        category: 'flaky',
        evidence: ['Failed 3 times'],
        recommendation: 'Remove',
        impact: 'low'
      });

      await manager.markTestProblematic('file.js::test1', {
        category: 'implementation-detail',
        evidence: ['Tests implementation'],
        recommendation: 'Rewrite',
        impact: 'medium'
      });

      const problematic = manager.getProblematicTests();
      expect(problematic).toHaveLength(1);
      expect(problematic[0].category).toBe('implementation-detail');
    });
  });

  describe('incrementTestRunCount', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
    });

    test('should increment test run count', async () => {
      const count1 = await manager.incrementTestRunCount();
      expect(count1).toBe(1);

      const count2 = await manager.incrementTestRunCount();
      expect(count2).toBe(2);
    });

    test('should save state after incrementing', async () => {
      await manager.incrementTestRunCount();

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const savedState = JSON.parse(await fs.readFile(statePath, 'utf8'));

      expect(savedState.totalTestRuns).toBe(1);
    });
  });

  describe('getProblematicTests', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
    });

    test('should return empty array initially', () => {
      const tests = manager.getProblematicTests();
      expect(tests).toEqual([]);
    });

    test('should return copy of problematic tests array', async () => {
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix',
        success: false
      });

      await manager.markTestProblematic('file.js::test1', {
        category: 'flaky',
        evidence: [],
        recommendation: 'Remove'
      });

      const tests1 = manager.getProblematicTests();
      const tests2 = manager.getProblematicTests();

      tests1.push({ testId: 'fake' });
      expect(tests2).toHaveLength(1);
    });
  });

  describe('clearState', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
      await manager.addFixAttempt('file.js::test1', {
        type: 'assertion',
        description: 'Fix',
        success: false
      });
    });

    test('should clear all state data', async () => {
      const oldSessionId = manager.getState().sessionId;
      await manager.clearState();
      const newState = manager.getState();

      expect(newState.sessionId).not.toBe(oldSessionId);
      expect(newState.totalTestRuns).toBe(0);
      expect(newState.testAttempts).toEqual({});
      expect(newState.problematicTests).toEqual([]);
    });

    test('should save cleared state', async () => {
      await manager.clearState();

      const statePath = path.join(tempDir, '.claudecode/test-quality-enforcer-state.json');
      const savedState = JSON.parse(await fs.readFile(statePath, 'utf8'));

      expect(savedState.totalTestRuns).toBe(0);
      expect(savedState.testAttempts).toEqual({});
    });
  });

  describe('getSessionInfo', () => {
    beforeEach(async () => {
      await manager.loadState(tempDir);
    });

    test('should return session information', () => {
      const info = manager.getSessionInfo();

      expect(info).toHaveProperty('sessionId');
      expect(info).toHaveProperty('startTime');
      expect(info).toHaveProperty('totalTestRuns');
    });

    test('should reflect current state', async () => {
      await manager.incrementTestRunCount();
      const info = manager.getSessionInfo();

      expect(info.totalTestRuns).toBe(1);
    });
  });

  describe('singleton instance', () => {
    test('should export singleton stateManager', () => {
      expect(stateManager).toBeInstanceOf(StateManager);
    });
  });
});
