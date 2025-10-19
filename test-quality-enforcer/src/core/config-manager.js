/**
 * Configuration Manager - Load, validate, and manage plugin configuration
 *
 * Handles loading user configuration from .claudecode/test-quality-enforcer.json,
 * merging with defaults, and validation against JSON schema.
 */

const path = require('path');
const { readJsonFile, fileExists } = require('../utils/file-utils');
const { validateConfig } = require('../utils/validation');
const { logger } = require('../utils/logger');

// Default configuration path relative to project root
const DEFAULT_CONFIG_FILENAME = '.claudecode/test-quality-enforcer.json';

class ConfigManager {
  /**
   * Creates a new ConfigManager instance
   */
  constructor() {
    this.config = null;
    this.configPath = null;
    this.defaults = null;
  }

  /**
   * Load default configuration from config file
   * @returns {Promise<Object>} Default configuration object
   * @private
   */
  async _loadDefaults() {
    if (this.defaults) {
      return this.defaults;
    }

    try {
      const defaultConfigPath = path.join(__dirname, '../../config/default-config.json');
      this.defaults = await readJsonFile(defaultConfigPath);
      return this.defaults;
    } catch (error) {
      logger.error('Failed to load default configuration', { error: error.message });
      throw new Error(`Failed to load default configuration: ${error.message}`);
    }
  }

  /**
   * Merge user configuration with defaults (deep merge)
   * @param {Object} userConfig - User configuration
   * @param {Object} defaults - Default configuration
   * @returns {Object} Merged configuration
   * @private
   */
  _mergeWithDefaults(userConfig, defaults) {
    const merged = { ...defaults };

    for (const [key, value] of Object.entries(userConfig)) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        // Deep merge for nested objects
        merged[key] = this._mergeWithDefaults(
          value,
          defaults[key] || {}
        );
      } else {
        // Direct assignment for primitives and arrays
        merged[key] = value;
      }
    }

    return merged;
  }

  /**
   * Load configuration from project directory
   * @param {string} projectPath - Path to project root directory
   * @returns {Promise<Object>} Loaded and validated configuration
   */
  async loadConfig(projectPath) {
    try {
      logger.debug('Loading configuration', { projectPath });

      // Load defaults
      const defaults = await this._loadDefaults();

      // Check for user configuration file
      this.configPath = path.join(projectPath, DEFAULT_CONFIG_FILENAME);
      const configExists = await fileExists(this.configPath);

      let userConfig = {};
      if (configExists) {
        logger.info('Loading user configuration', { path: this.configPath });
        try {
          userConfig = await readJsonFile(this.configPath);
        } catch (error) {
          logger.warn('Failed to load user configuration, using defaults', {
            error: error.message
          });
          userConfig = {};
        }
      } else {
        logger.info('No user configuration found, using defaults');
      }

      // Merge with defaults
      this.config = this._mergeWithDefaults(userConfig, defaults);

      // Validate configuration
      try {
        validateConfig(this.config);
        logger.info('Configuration loaded and validated successfully');
      } catch (error) {
        logger.error('Configuration validation failed', { error: error.message });
        throw new Error(`Invalid configuration: ${error.message}`);
      }

      return this.config;
    } catch (error) {
      logger.error('Failed to load configuration', { error: error.message });
      throw error;
    }
  }

  /**
   * Get current configuration
   * @returns {Object} Current configuration object
   * @throws {Error} If configuration not loaded
   */
  getConfig() {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call loadConfig() first.');
    }
    return { ...this.config }; // Return copy to prevent mutations
  }

  /**
   * Get a specific configuration value
   * @param {string} key - Configuration key (supports dot notation, e.g., 'coverageThresholds.lines')
   * @param {*} defaultValue - Default value if key not found
   * @returns {*} Configuration value
   */
  getValue(key, defaultValue = undefined) {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call loadConfig() first.');
    }

    const keys = key.split('.');
    let value = this.config;

    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        return defaultValue;
      }
    }

    return value;
  }

  /**
   * Check if a configuration key exists
   * @param {string} key - Configuration key (supports dot notation)
   * @returns {boolean} True if key exists
   */
  hasValue(key) {
    if (!this.config) {
      return false;
    }

    try {
      const notFound = Symbol('not-found');
      const value = this.getValue(key, notFound);
      return value !== notFound;
    } catch (error) {
      return false;
    }
  }

  /**
   * Update configuration values
   * @param {Object} updates - Configuration updates (will be merged with current config)
   * @returns {Object} Updated configuration
   */
  updateConfig(updates) {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call loadConfig() first.');
    }

    // Merge updates with current config
    this.config = this._mergeWithDefaults(updates, this.config);

    // Validate updated configuration
    try {
      validateConfig(this.config);
      logger.info('Configuration updated successfully');
    } catch (error) {
      logger.error('Configuration validation failed after update', {
        error: error.message
      });
      throw new Error(`Invalid configuration after update: ${error.message}`);
    }

    return { ...this.config };
  }

  /**
   * Reset configuration to defaults
   * @returns {Promise<Object>} Default configuration
   */
  async resetToDefaults() {
    const defaults = await this._loadDefaults();
    this.config = { ...defaults };
    logger.info('Configuration reset to defaults');
    return { ...this.config };
  }

  /**
   * Check if plugin is enabled
   * @returns {boolean} True if enabled
   */
  isEnabled() {
    return this.getValue('enabled', true);
  }

  /**
   * Check if auto-fix is enabled
   * @returns {boolean} True if auto-fix enabled
   */
  isAutoFixEnabled() {
    return this.getValue('autoFix', true);
  }

  /**
   * Check if verbose logging is enabled
   * @returns {boolean} True if verbose logging enabled
   */
  isVerboseLoggingEnabled() {
    return this.getValue('verboseLogging', false);
  }

  /**
   * Get maximum attempts per test
   * @returns {number} Max attempts
   */
  getMaxAttemptsPerTest() {
    return this.getValue('maxAttemptsPerTest', 3);
  }

  /**
   * Get coverage thresholds
   * @returns {Object} Coverage thresholds
   */
  getCoverageThresholds() {
    return this.getValue('coverageThresholds', {
      lines: 80,
      branches: 80,
      functions: 80,
      statements: 80
    });
  }

  /**
   * Get performance thresholds
   * @returns {Object} Performance thresholds
   */
  getPerformanceThresholds() {
    return this.getValue('performanceThresholds', {
      maxSuiteTime: 30000,
      maxTestTime: 1000,
      avgTestTime: 250
    });
  }

  /**
   * Get exclude patterns
   * @returns {string[]} Exclude patterns
   */
  getExcludePatterns() {
    return this.getValue('excludePatterns', []);
  }

  /**
   * Get report path
   * @returns {string} Report path
   */
  getReportPath() {
    return this.getValue('reportPath', './test-reports');
  }
}

// Export singleton instance and class
const configManager = new ConfigManager();

module.exports = {
  ConfigManager,
  configManager
};
