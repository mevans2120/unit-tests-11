/**
 * Unit tests for Logger utility
 */

const { Logger, LOG_LEVELS, logger } = require('../../../src/utils/logger');

describe('Logger', () => {
  let mockOutput;
  let mockError;
  let testLogger;

  beforeEach(() => {
    mockOutput = jest.fn();
    mockError = jest.fn();
    testLogger = new Logger({
      outputFn: mockOutput,
      errorFn: mockError
    });
  });

  describe('constructor', () => {
    test('should create logger with default options', () => {
      const l = new Logger();
      expect(l.verbose).toBe(false);
      expect(l.minLevel).toBe(LOG_LEVELS.INFO);
    });

    test('should create logger with verbose mode', () => {
      const l = new Logger({ verbose: true });
      expect(l.verbose).toBe(true);
      expect(l.minLevel).toBe(LOG_LEVELS.DEBUG);
    });

    test('should accept custom minLevel', () => {
      const l = new Logger({ minLevel: LOG_LEVELS.WARN });
      expect(l.minLevel).toBe(LOG_LEVELS.WARN);
    });

    test('should accept custom output functions', () => {
      const customOut = jest.fn();
      const customErr = jest.fn();
      const l = new Logger({ outputFn: customOut, errorFn: customErr });
      expect(l.outputFn).toBe(customOut);
      expect(l.errorFn).toBe(customErr);
    });
  });

  describe('debug', () => {
    test('should not log debug messages in non-verbose mode', () => {
      testLogger.debug('Test debug message');
      expect(mockOutput).not.toHaveBeenCalled();
    });

    test('should log debug messages in verbose mode', () => {
      testLogger.enableVerbose();
      testLogger.debug('Test debug message');
      expect(mockOutput).toHaveBeenCalled();
      expect(mockOutput.mock.calls[0][0]).toContain('[DEBUG]');
      expect(mockOutput.mock.calls[0][0]).toContain('Test debug message');
    });

    test('should include data object in debug log', () => {
      testLogger.enableVerbose();
      testLogger.debug('Test message', { key: 'value' });
      expect(mockOutput).toHaveBeenCalled();
      expect(mockOutput.mock.calls[0][0]).toContain('"key": "value"');
    });
  });

  describe('info', () => {
    test('should log info messages', () => {
      testLogger.info('Test info message');
      expect(mockOutput).toHaveBeenCalled();
      expect(mockOutput.mock.calls[0][0]).toContain('[INFO]');
      expect(mockOutput.mock.calls[0][0]).toContain('Test info message');
    });

    test('should include timestamp in info log', () => {
      testLogger.info('Test message');
      const logMessage = mockOutput.mock.calls[0][0];
      expect(logMessage).toMatch(/\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\]/);
    });

    test('should include data object in info log', () => {
      testLogger.info('Test message', { foo: 'bar' });
      expect(mockOutput.mock.calls[0][0]).toContain('"foo": "bar"');
    });
  });

  describe('warn', () => {
    test('should log warning messages', () => {
      testLogger.warn('Test warning');
      expect(mockOutput).toHaveBeenCalled();
      expect(mockOutput.mock.calls[0][0]).toContain('[WARN]');
      expect(mockOutput.mock.calls[0][0]).toContain('Test warning');
    });

    test('should include data in warning log', () => {
      testLogger.warn('Warning', { code: 123 });
      expect(mockOutput.mock.calls[0][0]).toContain('"code": 123');
    });
  });

  describe('error', () => {
    test('should log error messages to error output', () => {
      testLogger.error('Test error');
      expect(mockError).toHaveBeenCalled();
      expect(mockOutput).not.toHaveBeenCalled();
      expect(mockError.mock.calls[0][0]).toContain('[ERROR]');
      expect(mockError.mock.calls[0][0]).toContain('Test error');
    });

    test('should include error data', () => {
      testLogger.error('Error occurred', { message: 'Something failed' });
      expect(mockError.mock.calls[0][0]).toContain('"message": "Something failed"');
    });
  });

  describe('log levels', () => {
    test('should respect minimum log level', () => {
      testLogger.setLevel('WARN');
      testLogger.debug('Debug');
      testLogger.info('Info');
      testLogger.warn('Warn');
      testLogger.error('Error');

      expect(mockOutput).toHaveBeenCalledTimes(1); // Only warn
      expect(mockError).toHaveBeenCalledTimes(1); // Only error
    });

    test('should log all messages when level is DEBUG', () => {
      testLogger.setLevel('DEBUG');
      testLogger.debug('Debug');
      testLogger.info('Info');
      testLogger.warn('Warn');

      expect(mockOutput).toHaveBeenCalledTimes(3);
    });
  });

  describe('setLevel', () => {
    test('should set log level from string', () => {
      testLogger.setLevel('ERROR');
      expect(testLogger.minLevel).toBe(LOG_LEVELS.ERROR);
    });

    test('should handle lowercase level names', () => {
      testLogger.setLevel('warn');
      expect(testLogger.minLevel).toBe(LOG_LEVELS.WARN);
    });

    test('should throw error for invalid level', () => {
      expect(() => testLogger.setLevel('INVALID')).toThrow('Invalid log level');
    });
  });

  describe('enableVerbose/disableVerbose', () => {
    test('should enable verbose mode', () => {
      testLogger.enableVerbose();
      expect(testLogger.verbose).toBe(true);
      expect(testLogger.minLevel).toBe(LOG_LEVELS.DEBUG);
    });

    test('should disable verbose mode', () => {
      testLogger.enableVerbose();
      testLogger.disableVerbose();
      expect(testLogger.verbose).toBe(false);
      expect(testLogger.minLevel).toBe(LOG_LEVELS.INFO);
    });
  });

  describe('message formatting', () => {
    test('should format messages without data', () => {
      testLogger.info('Simple message');
      const message = mockOutput.mock.calls[0][0];
      expect(message).toMatch(/^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] \[INFO\] Simple message$/);
    });

    test('should format messages with empty data object', () => {
      testLogger.info('Message', {});
      const message = mockOutput.mock.calls[0][0];
      expect(message).not.toContain('\n');
    });

    test('should format messages with nested data', () => {
      testLogger.info('Message', { nested: { key: 'value' } });
      const message = mockOutput.mock.calls[0][0];
      expect(message).toContain('"nested"');
      expect(message).toContain('"key": "value"');
    });
  });

  describe('singleton logger', () => {
    test('should export default logger instance', () => {
      expect(logger).toBeInstanceOf(Logger);
    });
  });
});
