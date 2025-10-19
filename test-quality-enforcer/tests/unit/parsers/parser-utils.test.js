/**
 * Tests for parser-utils.js
 */

const {
  parseStackTrace,
  extractExpectedActual,
  parseValue,
  extractTestCounts,
  extractDuration,
  cleanAnsiCodes,
  splitLines,
  extractFilePath,
  normalizeTestName,
  allTestsPassed
} = require('../../../src/parsers/parser-utils');

describe('parser-utils', () => {
  describe('parseStackTrace', () => {
    test('should parse Jest-style stack trace', () => {
      const stack = 'at Object.<anonymous> (src/utils.test.js:13:20)';
      const result = parseStackTrace(stack);

      expect(result).toBeDefined();
      expect(result.filePath).toBe('src/utils.test.js');
      expect(result.line).toBe(13);
      expect(result.column).toBe(20);
    });

    test('should parse Vitest-style stack trace', () => {
      const stack = '❯ src/utils.test.js:13:23';
      const result = parseStackTrace(stack);

      expect(result).toBeDefined();
      expect(result.filePath).toBe('src/utils.test.js');
      expect(result.line).toBe(13);
    });

    test('should parse simple format', () => {
      const stack = 'src/utils.test.js:13:20';
      const result = parseStackTrace(stack);

      expect(result).toBeDefined();
      expect(result.filePath).toBe('src/utils.test.js');
    });

    test('should return null for invalid stack trace', () => {
      expect(parseStackTrace('invalid')).toBeNull();
      expect(parseStackTrace('')).toBeNull();
      expect(parseStackTrace(null)).toBeNull();
    });
  });

  describe('extractExpectedActual', () => {
    test('should extract Jest format', () => {
      const message = `
        expect(received).toBe(expected)
        Expected: "default"
        Received: null
      `;
      const result = extractExpectedActual(message);

      expect(result.expected).toBe('default');
      expect(result.actual).toBe(null);
    });

    test('should extract Vitest format', () => {
      const message = 'expected null to deeply equal "default"';
      const result = extractExpectedActual(message);

      expect(result.expected).toBe('default');
      expect(result.actual).toBe(null);
    });

    test('should extract Mocha format', () => {
      const message = 'expected null to equal "default"';
      const result = extractExpectedActual(message);

      expect(result.expected).toBe('default');
      expect(result.actual).toBe(null);
    });

    test('should handle no expected/actual', () => {
      const result = extractExpectedActual('some error message');

      expect(result.expected).toBeUndefined();
      expect(result.actual).toBeUndefined();
    });
  });

  describe('parseValue', () => {
    test('should parse null', () => {
      expect(parseValue('null')).toBe(null);
    });

    test('should parse undefined', () => {
      expect(parseValue('undefined')).toBe(undefined);
    });

    test('should parse booleans', () => {
      expect(parseValue('true')).toBe(true);
      expect(parseValue('false')).toBe(false);
    });

    test('should parse numbers', () => {
      expect(parseValue('42')).toBe(42);
      expect(parseValue('3.14')).toBe(3.14);
      expect(parseValue('-10')).toBe(-10);
    });

    test('should parse quoted strings', () => {
      expect(parseValue('"hello"')).toBe('hello');
      expect(parseValue("'world'")).toBe('world');
    });

    test('should return string as-is if cannot parse', () => {
      expect(parseValue('hello')).toBe('hello');
    });
  });

  describe('extractTestCounts', () => {
    test('should extract counts from output', () => {
      const output = 'Tests: 5 passed, 1 failed, 6 total';
      const patterns = {
        passed: /(\d+)\s+passed/,
        failed: /(\d+)\s+failed/,
        total: /(\d+)\s+total/
      };

      const result = extractTestCounts(output, patterns);

      expect(result.passed).toBe(5);
      expect(result.failed).toBe(1);
      expect(result.total).toBe(6);
    });

    test('should calculate total if not provided', () => {
      const output = 'Tests: 5 passed, 1 failed';
      const patterns = {
        passed: /(\d+)\s+passed/,
        failed: /(\d+)\s+failed/
      };

      const result = extractTestCounts(output, patterns);

      expect(result.total).toBe(6);
    });

    test('should handle missing patterns', () => {
      const result = extractTestCounts('', {});

      expect(result.passed).toBe(0);
      expect(result.failed).toBe(0);
      expect(result.total).toBe(0);
    });
  });

  describe('extractDuration', () => {
    test('should extract seconds', () => {
      const duration = extractDuration('Time: 1.234 s', /Time:\s+([\d.]+)\s*([a-z]+)?/i);
      expect(duration).toBe(1234);
    });

    test('should extract milliseconds', () => {
      const duration = extractDuration('Time: 500 ms', /Time:\s+([\d.]+)\s*([a-z]+)?/i);
      expect(duration).toBe(500);
    });

    test('should extract minutes', () => {
      const duration = extractDuration('Time: 2 m', /Time:\s+([\d.]+)\s*([a-z]+)?/i);
      expect(duration).toBe(120000);
    });

    test('should default to seconds if no unit', () => {
      const duration = extractDuration('Time: 5', /Time:\s+([\d.]+)/);
      expect(duration).toBe(5000);
    });

    test('should return 0 for no match', () => {
      const duration = extractDuration('no duration', /Time:\s+([\d.]+)/);
      expect(duration).toBe(0);
    });
  });

  describe('cleanAnsiCodes', () => {
    test('should remove ANSI color codes', () => {
      const colored = '\x1b[32mPASS\x1b[0m test.js';
      const clean = cleanAnsiCodes(colored);

      expect(clean).toBe('PASS test.js');
      expect(clean).not.toContain('\x1b');
    });

    test('should handle text without ANSI codes', () => {
      const text = 'PASS test.js';
      expect(cleanAnsiCodes(text)).toBe(text);
    });

    test('should handle empty input', () => {
      expect(cleanAnsiCodes('')).toBe('');
      expect(cleanAnsiCodes(null)).toBe('');
    });
  });

  describe('splitLines', () => {
    test('should split on newlines', () => {
      const lines = splitLines('line1\nline2\nline3');
      expect(lines).toEqual(['line1', 'line2', 'line3']);
    });

    test('should handle CRLF', () => {
      const lines = splitLines('line1\r\nline2\r\nline3');
      expect(lines).toEqual(['line1', 'line2', 'line3']);
    });

    test('should handle empty input', () => {
      expect(splitLines('')).toEqual(['']);
      expect(splitLines(null)).toEqual([]);
    });
  });

  describe('extractFilePath', () => {
    test('should extract from PASS/FAIL markers', () => {
      const path = extractFilePath('PASS  src/utils.test.js');
      expect(path).toBe('src/utils.test.js');
    });

    test('should extract from at statements', () => {
      const path = extractFilePath('at Object.<anonymous> (src/utils.test.js:13:20)');
      expect(path).toBe('src/utils.test.js');
    });

    test('should return null if no path found', () => {
      expect(extractFilePath('no path here')).toBeNull();
      expect(extractFilePath('')).toBeNull();
    });
  });

  describe('normalizeTestName', () => {
    test('should remove extra whitespace', () => {
      const normalized = normalizeTestName('should   handle   null');
      expect(normalized).toBe('should handle null');
    });

    test('should convert › to >', () => {
      const normalized = normalizeTestName('Utils › should work');
      expect(normalized).toBe('Utils > should work');
    });

    test('should trim whitespace', () => {
      const normalized = normalizeTestName('  test name  ');
      expect(normalized).toBe('test name');
    });

    test('should handle empty input', () => {
      expect(normalizeTestName('')).toBe('');
      expect(normalizeTestName(null)).toBe('');
    });
  });

  describe('allTestsPassed', () => {
    test('should detect Jest passing output', () => {
      const output = 'Tests: 5 passed, 5 total';
      expect(allTestsPassed(output)).toBe(true);
    });

    test('should detect Vitest passing output', () => {
      const output = 'Test Files  1 passed (1)\nTests  5 passed (5)';
      expect(allTestsPassed(output)).toBe(true);
    });

    test('should detect Mocha passing output', () => {
      const output = '5 passing (15ms)';
      expect(allTestsPassed(output)).toBe(true);
    });

    test('should detect failures', () => {
      const output = 'FAIL test.js\nTests: 1 failed, 4 passed';
      expect(allTestsPassed(output)).toBe(false);
    });

    test('should handle empty output', () => {
      expect(allTestsPassed('')).toBe(false);
      expect(allTestsPassed(null)).toBe(false);
    });
  });
});
