/**
 * Tests for command-patterns.js
 */

const {
  isTestCommand,
  isTestFile,
  detectFrameworkFromCommand,
  detectFrameworkFromOutput,
  getFrameworkFlags,
  TEST_COMMAND_PATTERNS,
  TEST_FILE_PATTERNS,
  FRAMEWORK_COMMAND_PATTERNS
} = require('../../../src/detection/command-patterns');

describe('command-patterns', () => {
  describe('isTestCommand', () => {
    test('should detect npm test', () => {
      expect(isTestCommand('npm test')).toBe(true);
      expect(isTestCommand('npm run test')).toBe(true);
    });

    test('should detect yarn test', () => {
      expect(isTestCommand('yarn test')).toBe(true);
      expect(isTestCommand('yarn run test')).toBe(true);
    });

    test('should detect pnpm test', () => {
      expect(isTestCommand('pnpm test')).toBe(true);
      expect(isTestCommand('pnpm run test')).toBe(true);
    });

    test('should detect npx jest', () => {
      expect(isTestCommand('npx jest')).toBe(true);
      expect(isTestCommand('npx jest --coverage')).toBe(true);
    });

    test('should detect npx vitest', () => {
      expect(isTestCommand('npx vitest')).toBe(true);
      expect(isTestCommand('npx vitest run')).toBe(true);
    });

    test('should detect npx mocha', () => {
      expect(isTestCommand('npx mocha')).toBe(true);
      expect(isTestCommand('npx mocha test/*.js')).toBe(true);
    });

    test('should detect node --test', () => {
      expect(isTestCommand('node --test')).toBe(true);
      expect(isTestCommand('node --test src/**/*.test.js')).toBe(true);
    });

    test('should detect direct framework commands', () => {
      expect(isTestCommand('jest')).toBe(true);
      expect(isTestCommand('vitest')).toBe(true);
      expect(isTestCommand('mocha')).toBe(true);
    });

    test('should detect test scripts with custom names', () => {
      expect(isTestCommand('npm run test:unit')).toBe(true);
      expect(isTestCommand('yarn test:integration')).toBe(true);
    });

    test('should return false for non-test commands', () => {
      expect(isTestCommand('npm install')).toBe(false);
      expect(isTestCommand('npm run build')).toBe(false);
      expect(isTestCommand('yarn add package')).toBe(false);
      expect(isTestCommand('ls -la')).toBe(false);
    });

    test('should handle invalid input', () => {
      expect(isTestCommand(null)).toBe(false);
      expect(isTestCommand(undefined)).toBe(false);
      expect(isTestCommand('')).toBe(false);
      expect(isTestCommand(123)).toBe(false);
    });
  });

  describe('isTestFile', () => {
    test('should detect .test.js files', () => {
      expect(isTestFile('utils.test.js')).toBe(true);
      expect(isTestFile('src/utils.test.js')).toBe(true);
      expect(isTestFile('/absolute/path/utils.test.js')).toBe(true);
    });

    test('should detect .spec.js files', () => {
      expect(isTestFile('utils.spec.js')).toBe(true);
      expect(isTestFile('src/utils.spec.js')).toBe(true);
    });

    test('should detect TypeScript test files', () => {
      expect(isTestFile('utils.test.ts')).toBe(true);
      expect(isTestFile('utils.spec.ts')).toBe(true);
      expect(isTestFile('component.test.tsx')).toBe(true);
      expect(isTestFile('component.spec.tsx')).toBe(true);
    });

    test('should detect JSX test files', () => {
      expect(isTestFile('component.test.jsx')).toBe(true);
      expect(isTestFile('component.spec.jsx')).toBe(true);
    });

    test('should detect module test files', () => {
      expect(isTestFile('utils.test.mjs')).toBe(true);
      expect(isTestFile('utils.test.cjs')).toBe(true);
    });

    test('should return false for non-test files', () => {
      expect(isTestFile('utils.js')).toBe(false);
      expect(isTestFile('component.jsx')).toBe(false);
      expect(isTestFile('index.ts')).toBe(false);
      expect(isTestFile('README.md')).toBe(false);
    });

    test('should handle invalid input', () => {
      expect(isTestFile(null)).toBe(false);
      expect(isTestFile(undefined)).toBe(false);
      expect(isTestFile('')).toBe(false);
    });
  });

  describe('detectFrameworkFromCommand', () => {
    test('should detect jest from command', () => {
      expect(detectFrameworkFromCommand('npx jest')).toBe('jest');
      expect(detectFrameworkFromCommand('jest --coverage')).toBe('jest');
      expect(detectFrameworkFromCommand('node_modules/.bin/jest')).toBe('jest');
    });

    test('should detect vitest from command', () => {
      expect(detectFrameworkFromCommand('npx vitest')).toBe('vitest');
      expect(detectFrameworkFromCommand('vitest run')).toBe('vitest');
      expect(detectFrameworkFromCommand('node_modules/.bin/vitest')).toBe('vitest');
    });

    test('should detect mocha from command', () => {
      expect(detectFrameworkFromCommand('npx mocha')).toBe('mocha');
      expect(detectFrameworkFromCommand('mocha test/*.js')).toBe('mocha');
      expect(detectFrameworkFromCommand('node_modules/.bin/mocha')).toBe('mocha');
    });

    test('should detect node test runner', () => {
      expect(detectFrameworkFromCommand('node --test')).toBe('node');
    });

    test('should return null for unknown commands', () => {
      expect(detectFrameworkFromCommand('npm test')).toBe(null);
      expect(detectFrameworkFromCommand('yarn test')).toBe(null);
      expect(detectFrameworkFromCommand('npm run build')).toBe(null);
    });

    test('should handle invalid input', () => {
      expect(detectFrameworkFromCommand(null)).toBe(null);
      expect(detectFrameworkFromCommand(undefined)).toBe(null);
      expect(detectFrameworkFromCommand('')).toBe(null);
    });
  });

  describe('detectFrameworkFromOutput', () => {
    test('should detect jest from output', () => {
      const jestOutput = `
        PASS  src/utils.test.js
        Test Suites: 1 passed, 1 total
        Tests:       3 passed, 3 total
        Snapshots:   0 total
      `;
      expect(detectFrameworkFromOutput(jestOutput)).toBe('jest');
    });

    test('should detect vitest from output', () => {
      const vitestOutput = `
        ✓ src/utils.test.js (3)
        Test Files  1 passed (1)
        Tests  3 passed (3)
        Duration  1.23s
      `;
      expect(detectFrameworkFromOutput(vitestOutput)).toBe('vitest');
    });

    test('should detect mocha from output', () => {
      const mochaOutput = `
        Utils
          ✓ should work

        3 passing (15ms)
      `;
      expect(detectFrameworkFromOutput(mochaOutput)).toBe('mocha');
    });

    test('should return null for unrecognized output', () => {
      expect(detectFrameworkFromOutput('some random output')).toBe(null);
    });

    test('should handle invalid input', () => {
      expect(detectFrameworkFromOutput(null)).toBe(null);
      expect(detectFrameworkFromOutput(undefined)).toBe(null);
      expect(detectFrameworkFromOutput('')).toBe(null);
    });
  });

  describe('getFrameworkFlags', () => {
    test('should return jest flags', () => {
      const flags = getFrameworkFlags('jest');
      expect(flags).toHaveProperty('verbose');
      expect(flags).toHaveProperty('coverage');
      expect(flags).toHaveProperty('watch');
    });

    test('should return vitest flags', () => {
      const flags = getFrameworkFlags('vitest');
      expect(flags).toHaveProperty('verbose');
      expect(flags).toHaveProperty('coverage');
      expect(flags).toHaveProperty('watch');
    });

    test('should return mocha flags', () => {
      const flags = getFrameworkFlags('mocha');
      expect(flags).toHaveProperty('verbose');
      expect(flags).toHaveProperty('watch');
    });

    test('should return empty object for unknown framework', () => {
      const flags = getFrameworkFlags('unknown');
      expect(flags).toEqual({});
    });
  });

  describe('Pattern constants', () => {
    test('TEST_COMMAND_PATTERNS should be an array', () => {
      expect(Array.isArray(TEST_COMMAND_PATTERNS)).toBe(true);
      expect(TEST_COMMAND_PATTERNS.length).toBeGreaterThan(0);
    });

    test('TEST_FILE_PATTERNS should be an array', () => {
      expect(Array.isArray(TEST_FILE_PATTERNS)).toBe(true);
      expect(TEST_FILE_PATTERNS.length).toBeGreaterThan(0);
    });

    test('FRAMEWORK_COMMAND_PATTERNS should have framework entries', () => {
      expect(FRAMEWORK_COMMAND_PATTERNS).toHaveProperty('jest');
      expect(FRAMEWORK_COMMAND_PATTERNS).toHaveProperty('vitest');
      expect(FRAMEWORK_COMMAND_PATTERNS).toHaveProperty('mocha');
    });
  });
});
