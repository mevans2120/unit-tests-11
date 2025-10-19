/**
 * Unit tests for Config Manager
 */

const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { ConfigManager, configManager } = require('../../../src/core/config-manager');

describe('ConfigManager', () => {
  let manager;
  let tempDir;

  beforeEach(async () => {
    manager = new ConfigManager();
    tempDir = path.join(os.tmpdir(), `test-config-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });
  });

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('loadConfig', () => {
    test('should load default config when no user config exists', async () => {
      const config = await manager.loadConfig(tempDir);

      expect(config).toBeDefined();
      expect(config.enabled).toBe(true);
      expect(config.maxAttemptsPerTest).toBe(3);
      expect(config.coverageThresholds).toBeDefined();
      expect(config.performanceThresholds).toBeDefined();
    });

    test('should merge user config with defaults', async () => {
      const userConfig = {
        maxAttemptsPerTest: 5,
        verboseLogging: true
      };

      const configDir = path.join(tempDir, '.claudecode');
      await fs.mkdir(configDir, { recursive: true });
      const configPath = path.join(configDir, 'test-quality-enforcer.json');
      await fs.writeFile(configPath, JSON.stringify(userConfig));

      const config = await manager.loadConfig(tempDir);

      expect(config.maxAttemptsPerTest).toBe(5);
      expect(config.verboseLogging).toBe(true);
      expect(config.enabled).toBe(true); // from defaults
    });

    test('should deep merge nested objects', async () => {
      const userConfig = {
        coverageThresholds: {
          lines: 90
        }
      };

      const configDir = path.join(tempDir, '.claudecode');
      await fs.mkdir(configDir, { recursive: true });
      const configPath = path.join(configDir, 'test-quality-enforcer.json');
      await fs.writeFile(configPath, JSON.stringify(userConfig));

      const config = await manager.loadConfig(tempDir);

      expect(config.coverageThresholds.lines).toBe(90);
      expect(config.coverageThresholds.branches).toBe(80); // from defaults
    });

    test('should throw error for invalid config', async () => {
      const invalidConfig = {
        enabled: 'not a boolean',
        maxAttemptsPerTest: 3,
        coverageThresholds: {
          lines: 80,
          branches: 80,
          functions: 80,
          statements: 80
        },
        performanceThresholds: {
          maxSuiteTime: 30000,
          maxTestTime: 1000,
          avgTestTime: 250
        },
        excludePatterns: [],
        reportPath: './reports',
        autoFix: true,
        verboseLogging: false
      };

      const configDir = path.join(tempDir, '.claudecode');
      await fs.mkdir(configDir, { recursive: true });
      const configPath = path.join(configDir, 'test-quality-enforcer.json');
      await fs.writeFile(configPath, JSON.stringify(invalidConfig));

      await expect(manager.loadConfig(tempDir)).rejects.toThrow('Invalid configuration');
    });

    test('should use defaults if user config is invalid JSON', async () => {
      const configDir = path.join(tempDir, '.claudecode');
      await fs.mkdir(configDir, { recursive: true });
      const configPath = path.join(configDir, 'test-quality-enforcer.json');
      await fs.writeFile(configPath, 'invalid json');

      const config = await manager.loadConfig(tempDir);
      expect(config.maxAttemptsPerTest).toBe(3); // from defaults
    });
  });

  describe('getConfig', () => {
    test('should return config after loading', async () => {
      await manager.loadConfig(tempDir);
      const config = manager.getConfig();

      expect(config).toBeDefined();
      expect(config.enabled).toBe(true);
    });

    test('should throw error if config not loaded', () => {
      expect(() => manager.getConfig()).toThrow('Configuration not loaded');
    });

    test('should return copy of config to prevent mutations', async () => {
      await manager.loadConfig(tempDir);
      const config1 = manager.getConfig();
      const config2 = manager.getConfig();

      config1.enabled = false;
      expect(config2.enabled).toBe(true);
    });
  });

  describe('getValue', () => {
    beforeEach(async () => {
      await manager.loadConfig(tempDir);
    });

    test('should get top-level config value', () => {
      expect(manager.getValue('enabled')).toBe(true);
      expect(manager.getValue('maxAttemptsPerTest')).toBe(3);
    });

    test('should get nested config value with dot notation', () => {
      expect(manager.getValue('coverageThresholds.lines')).toBe(80);
      expect(manager.getValue('performanceThresholds.maxSuiteTime')).toBe(30000);
    });

    test('should return default value for non-existent key', () => {
      expect(manager.getValue('nonexistent', 'default')).toBe('default');
    });

    test('should return undefined for non-existent key without default', () => {
      expect(manager.getValue('nonexistent')).toBeUndefined();
    });

    test('should throw error if config not loaded', () => {
      const newManager = new ConfigManager();
      expect(() => newManager.getValue('enabled')).toThrow('Configuration not loaded');
    });
  });

  describe('hasValue', () => {
    beforeEach(async () => {
      await manager.loadConfig(tempDir);
    });

    test('should return true for existing key', () => {
      expect(manager.hasValue('enabled')).toBe(true);
      expect(manager.hasValue('coverageThresholds.lines')).toBe(true);
    });

    test('should return false for non-existent key', () => {
      expect(manager.hasValue('nonexistent')).toBe(false);
      expect(manager.hasValue('coverageThresholds.nonexistent')).toBe(false);
    });

    test('should return false if config not loaded', () => {
      const newManager = new ConfigManager();
      expect(newManager.hasValue('enabled')).toBe(false);
    });
  });

  describe('updateConfig', () => {
    beforeEach(async () => {
      await manager.loadConfig(tempDir);
    });

    test('should update config values', () => {
      manager.updateConfig({ maxAttemptsPerTest: 5 });
      expect(manager.getValue('maxAttemptsPerTest')).toBe(5);
    });

    test('should merge nested updates', () => {
      manager.updateConfig({
        coverageThresholds: { lines: 90 }
      });

      expect(manager.getValue('coverageThresholds.lines')).toBe(90);
      expect(manager.getValue('coverageThresholds.branches')).toBe(80);
    });

    test('should throw error for invalid update', () => {
      expect(() => manager.updateConfig({ enabled: 'not boolean' }))
        .toThrow('Invalid configuration after update');
    });

    test('should throw error if config not loaded', () => {
      const newManager = new ConfigManager();
      expect(() => newManager.updateConfig({ enabled: false }))
        .toThrow('Configuration not loaded');
    });
  });

  describe('resetToDefaults', () => {
    beforeEach(async () => {
      await manager.loadConfig(tempDir);
    });

    test('should reset config to defaults', async () => {
      manager.updateConfig({ maxAttemptsPerTest: 5 });
      await manager.resetToDefaults();

      expect(manager.getValue('maxAttemptsPerTest')).toBe(3);
    });

    test('should remove user customizations', async () => {
      manager.updateConfig({ verboseLogging: true });
      await manager.resetToDefaults();

      expect(manager.getValue('verboseLogging')).toBe(false);
    });
  });

  describe('convenience methods', () => {
    beforeEach(async () => {
      await manager.loadConfig(tempDir);
    });

    test('isEnabled should return enabled state', () => {
      expect(manager.isEnabled()).toBe(true);
      manager.updateConfig({ enabled: false });
      expect(manager.isEnabled()).toBe(false);
    });

    test('isAutoFixEnabled should return autoFix state', () => {
      expect(manager.isAutoFixEnabled()).toBe(true);
      manager.updateConfig({ autoFix: false });
      expect(manager.isAutoFixEnabled()).toBe(false);
    });

    test('isVerboseLoggingEnabled should return verboseLogging state', () => {
      expect(manager.isVerboseLoggingEnabled()).toBe(false);
      manager.updateConfig({ verboseLogging: true });
      expect(manager.isVerboseLoggingEnabled()).toBe(true);
    });

    test('getMaxAttemptsPerTest should return maxAttemptsPerTest', () => {
      expect(manager.getMaxAttemptsPerTest()).toBe(3);
    });

    test('getCoverageThresholds should return coverage thresholds', () => {
      const thresholds = manager.getCoverageThresholds();
      expect(thresholds.lines).toBe(80);
      expect(thresholds.branches).toBe(80);
    });

    test('getPerformanceThresholds should return performance thresholds', () => {
      const thresholds = manager.getPerformanceThresholds();
      expect(thresholds.maxSuiteTime).toBe(30000);
      expect(thresholds.maxTestTime).toBe(1000);
    });

    test('getExcludePatterns should return exclude patterns', () => {
      const patterns = manager.getExcludePatterns();
      expect(Array.isArray(patterns)).toBe(true);
    });

    test('getReportPath should return report path', () => {
      expect(manager.getReportPath()).toBe('./test-reports');
    });
  });

  describe('singleton instance', () => {
    test('should export singleton configManager', () => {
      expect(configManager).toBeInstanceOf(ConfigManager);
    });
  });
});
