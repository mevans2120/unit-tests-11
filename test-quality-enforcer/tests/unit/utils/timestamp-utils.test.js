/**
 * Unit tests for Timestamp Utilities
 */

const {
  getCurrentTimestamp,
  formatTimestampForFilename,
  formatTimestampForDisplay,
  getElapsedTime,
  formatDuration,
  parseTimestamp,
  isTimestampRecent
} = require('../../../src/utils/timestamp-utils');

describe('Timestamp Utils', () => {
  describe('getCurrentTimestamp', () => {
    test('should return ISO timestamp string', () => {
      const timestamp = getCurrentTimestamp();
      expect(typeof timestamp).toBe('string');
      expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });

    test('should return valid date', () => {
      const timestamp = getCurrentTimestamp();
      const date = new Date(timestamp);
      expect(date.toString()).not.toBe('Invalid Date');
    });
  });

  describe('formatTimestampForFilename', () => {
    test('should format date for filename', () => {
      const date = new Date('2024-01-15T14:30:22Z');
      const formatted = formatTimestampForFilename(date);
      expect(formatted).toMatch(/^\d{8}-\d{6}$/);
    });

    test('should format current date when no argument', () => {
      const formatted = formatTimestampForFilename();
      expect(formatted).toMatch(/^\d{8}-\d{6}$/);
    });

    test('should handle ISO string input', () => {
      const formatted = formatTimestampForFilename('2024-01-15T14:30:22Z');
      expect(formatted).toBe('20240115-143022');
    });

    test('should handle timestamp number input', () => {
      const timestamp = new Date('2024-01-15T14:30:22Z').getTime();
      const formatted = formatTimestampForFilename(timestamp);
      expect(formatted).toBe('20240115-143022');
    });

    test('should throw error for invalid date', () => {
      expect(() => formatTimestampForFilename('invalid')).toThrow('Invalid date');
    });

    test('should pad single digits', () => {
      const date = new Date('2024-01-05T09:05:08Z');
      const formatted = formatTimestampForFilename(date);
      expect(formatted).toBe('20240105-090508');
    });
  });

  describe('formatTimestampForDisplay', () => {
    test('should format date for display', () => {
      const date = new Date('2024-01-15T14:30:22Z');
      const formatted = formatTimestampForDisplay(date);
      expect(formatted).toContain('2024');
      expect(formatted).toContain('January');
    });

    test('should handle current date when no argument', () => {
      const formatted = formatTimestampForDisplay();
      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });

    test('should throw error for invalid date', () => {
      expect(() => formatTimestampForDisplay('invalid')).toThrow('Invalid date');
    });
  });

  describe('getElapsedTime', () => {
    test('should calculate elapsed time in milliseconds', () => {
      const start = new Date('2024-01-15T14:30:00Z');
      const end = new Date('2024-01-15T14:30:05Z');
      const elapsed = getElapsedTime(start, end);
      expect(elapsed).toBe(5000);
    });

    test('should use current time for end when not provided', () => {
      const start = Date.now() - 1000; // 1 second ago
      const elapsed = getElapsedTime(start);
      expect(elapsed).toBeGreaterThanOrEqual(1000);
      expect(elapsed).toBeLessThan(2000);
    });

    test('should handle ISO string inputs', () => {
      const elapsed = getElapsedTime(
        '2024-01-15T14:30:00Z',
        '2024-01-15T14:30:10Z'
      );
      expect(elapsed).toBe(10000);
    });

    test('should throw error for invalid start time', () => {
      expect(() => getElapsedTime('invalid', new Date())).toThrow('Invalid date');
    });

    test('should throw error for invalid end time', () => {
      expect(() => getElapsedTime(new Date(), 'invalid')).toThrow('Invalid date');
    });
  });

  describe('formatDuration', () => {
    test('should format milliseconds', () => {
      expect(formatDuration(250)).toBe('250ms');
      expect(formatDuration(999)).toBe('999ms');
    });

    test('should format seconds', () => {
      expect(formatDuration(1000)).toBe('1.0s');
      expect(formatDuration(1500)).toBe('1.5s');
      expect(formatDuration(59999)).toBe('60.0s');
    });

    test('should format minutes and seconds', () => {
      expect(formatDuration(60000)).toBe('1m');
      expect(formatDuration(90000)).toBe('1m 30s');
      expect(formatDuration(125000)).toBe('2m 5s');
    });

    test('should format hours and minutes', () => {
      expect(formatDuration(3600000)).toBe('1h');
      expect(formatDuration(5400000)).toBe('1h 30m');
      expect(formatDuration(7200000)).toBe('2h');
    });

    test('should format hours with seconds when no minutes', () => {
      expect(formatDuration(3605000)).toBe('1h 5s');
    });

    test('should handle zero duration', () => {
      expect(formatDuration(0)).toBe('0ms');
    });

    test('should throw error for negative duration', () => {
      expect(() => formatDuration(-100)).toThrow('non-negative number');
    });

    test('should throw error for non-number', () => {
      expect(() => formatDuration('invalid')).toThrow('non-negative number');
    });
  });

  describe('parseTimestamp', () => {
    test('should parse ISO timestamp to Date', () => {
      const date = parseTimestamp('2024-01-15T14:30:22Z');
      expect(date).toBeInstanceOf(Date);
      expect(date.getFullYear()).toBe(2024);
      expect(date.getMonth()).toBe(0); // January
    });

    test('should throw error for invalid timestamp', () => {
      expect(() => parseTimestamp('invalid')).toThrow('Invalid ISO timestamp');
    });

    test('should handle various ISO formats', () => {
      expect(() => parseTimestamp('2024-01-15T14:30:22.123Z')).not.toThrow();
      expect(() => parseTimestamp('2024-01-15T14:30:22+00:00')).not.toThrow();
    });
  });

  describe('isTimestampRecent', () => {
    test('should return true for recent timestamp', () => {
      const recent = new Date(Date.now() - 500); // 0.5 seconds ago
      expect(isTimestampRecent(recent, 1000)).toBe(true);
    });

    test('should return false for old timestamp', () => {
      const old = new Date(Date.now() - 5000); // 5 seconds ago
      expect(isTimestampRecent(old, 1000)).toBe(false);
    });

    test('should handle ISO string input', () => {
      const recent = new Date(Date.now() - 500).toISOString();
      expect(isTimestampRecent(recent, 1000)).toBe(true);
    });

    test('should return false for invalid timestamp', () => {
      expect(isTimestampRecent('invalid', 1000)).toBe(false);
    });

    test('should handle edge case of exactly max age', () => {
      const timestamp = new Date(Date.now() - 1000);
      // May be true or false due to timing, just check it doesn't crash
      const result = isTimestampRecent(timestamp, 1000);
      expect(typeof result).toBe('boolean');
    });
  });
});
