/**
 * Logger - Logging utility with multiple log levels
 *
 * Provides structured logging with timestamps and log levels.
 * Supports debug, info, warn, and error levels with optional verbose mode.
 */

const LOG_LEVELS = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3
};

class Logger {
  /**
   * Creates a new Logger instance
   * @param {Object} options - Logger options
   * @param {boolean} options.verbose - Enable verbose logging (includes DEBUG level)
   * @param {number} options.minLevel - Minimum log level to display
   * @param {Function} options.outputFn - Custom output function (default: console.log)
   */
  constructor(options = {}) {
    this.verbose = options.verbose || false;
    this.minLevel = options.minLevel !== undefined
      ? options.minLevel
      : (this.verbose ? LOG_LEVELS.DEBUG : LOG_LEVELS.INFO);
    this.outputFn = options.outputFn || console.log;
    this.errorFn = options.errorFn || console.error;
  }

  /**
   * Get current timestamp in ISO format
   * @returns {string} ISO timestamp
   * @private
   */
  _getTimestamp() {
    return new Date().toISOString();
  }

  /**
   * Format log message with timestamp and level
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {Object} data - Additional data to log
   * @returns {string} Formatted log message
   * @private
   */
  _formatMessage(level, message, data = null) {
    const timestamp = this._getTimestamp();
    const base = `[${timestamp}] [${level}] ${message}`;

    if (data && Object.keys(data).length > 0) {
      return `${base}\n${JSON.stringify(data, null, 2)}`;
    }

    return base;
  }

  /**
   * Log message if level is enabled
   * @param {number} level - Log level value
   * @param {string} levelName - Log level name
   * @param {string} message - Log message
   * @param {Object} data - Additional data
   * @private
   */
  _log(level, levelName, message, data = null) {
    if (level >= this.minLevel) {
      const formatted = this._formatMessage(levelName, message, data);

      if (level >= LOG_LEVELS.ERROR) {
        this.errorFn(formatted);
      } else {
        this.outputFn(formatted);
      }
    }
  }

  /**
   * Log debug message (only in verbose mode)
   * @param {string} message - Debug message
   * @param {Object} data - Additional data to log
   */
  debug(message, data = null) {
    this._log(LOG_LEVELS.DEBUG, 'DEBUG', message, data);
  }

  /**
   * Log info message
   * @param {string} message - Info message
   * @param {Object} data - Additional data to log
   */
  info(message, data = null) {
    this._log(LOG_LEVELS.INFO, 'INFO', message, data);
  }

  /**
   * Log warning message
   * @param {string} message - Warning message
   * @param {Object} data - Additional data to log
   */
  warn(message, data = null) {
    this._log(LOG_LEVELS.WARN, 'WARN', message, data);
  }

  /**
   * Log error message
   * @param {string} message - Error message
   * @param {Object} data - Additional data to log (can include error object)
   */
  error(message, data = null) {
    this._log(LOG_LEVELS.ERROR, 'ERROR', message, data);
  }

  /**
   * Enable verbose mode (includes debug logs)
   */
  enableVerbose() {
    this.verbose = true;
    this.minLevel = LOG_LEVELS.DEBUG;
  }

  /**
   * Disable verbose mode (excludes debug logs)
   */
  disableVerbose() {
    this.verbose = false;
    this.minLevel = LOG_LEVELS.INFO;
  }

  /**
   * Set minimum log level
   * @param {string} level - Log level name (DEBUG, INFO, WARN, ERROR)
   */
  setLevel(level) {
    const levelUpper = level.toUpperCase();
    if (LOG_LEVELS[levelUpper] !== undefined) {
      this.minLevel = LOG_LEVELS[levelUpper];
    } else {
      throw new Error(`Invalid log level: ${level}. Must be one of: DEBUG, INFO, WARN, ERROR`);
    }
  }
}

// Export singleton instance and class
const defaultLogger = new Logger();

module.exports = {
  Logger,
  LOG_LEVELS,
  logger: defaultLogger
};
