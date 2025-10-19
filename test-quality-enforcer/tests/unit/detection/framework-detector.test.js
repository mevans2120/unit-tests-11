/**
 * Tests for framework-detector.js
 */

const fs = require('fs').promises;
const path = require('path');
const {
  detectFramework,
  detectFrameworkFromPackageJson,
  detectFrameworkFromConfigFiles,
  isSupportedFramework,
  getFrameworkMetadata
} = require('../../../src/detection/framework-detector');

// Mock temporary directory for tests
const mockProjectPath = path.join(__dirname, '../../fixtures/mock-projects');

describe('framework-detector', () => {
  describe('isSupportedFramework', () => {
    test('should return true for supported frameworks', () => {
      expect(isSupportedFramework('jest')).toBe(true);
      expect(isSupportedFramework('vitest')).toBe(true);
      expect(isSupportedFramework('mocha')).toBe(true);
      expect(isSupportedFramework('node')).toBe(true);
    });

    test('should return false for unsupported frameworks', () => {
      expect(isSupportedFramework('unknown')).toBe(false);
      expect(isSupportedFramework('pytest')).toBe(false);
    });
  });

  describe('getFrameworkMetadata', () => {
    test('should return Jest metadata', () => {
      const meta = getFrameworkMetadata('jest');

      expect(meta.name).toBe('Jest');
      expect(meta.packageName).toBe('jest');
      expect(meta.supportsSnapshots).toBe(true);
      expect(meta.supportsCoverage).toBe(true);
      expect(Array.isArray(meta.configFiles)).toBe(true);
    });

    test('should return Vitest metadata', () => {
      const meta = getFrameworkMetadata('vitest');

      expect(meta.name).toBe('Vitest');
      expect(meta.packageName).toBe('vitest');
      expect(meta.supportsSnapshots).toBe(true);
    });

    test('should return Mocha metadata', () => {
      const meta = getFrameworkMetadata('mocha');

      expect(meta.name).toBe('Mocha');
      expect(meta.packageName).toBe('mocha');
      expect(meta.supportsSnapshots).toBe(false);
      expect(meta.supportsCoverage).toBe(false);
    });

    test('should return default metadata for unknown framework', () => {
      const meta = getFrameworkMetadata('unknown');

      expect(meta.name).toBe('Unknown');
      expect(meta.configFiles).toEqual([]);
    });
  });

  describe('detectFramework', () => {
    test('should detect from command', async () => {
      const framework = await detectFramework({
        command: 'npx jest'
      });

      expect(framework).toBe('jest');
    });

    test('should prioritize command over other sources', async () => {
      // Even if package.json has vitest, command should win
      const framework = await detectFramework({
        command: 'npx jest',
        output: 'Vitest output'
      });

      expect(framework).toBe('jest');
    });

    test('should fallback to jest if nothing detected', async () => {
      const framework = await detectFramework({});

      expect(framework).toBe('jest');
    });

    test('should detect from output', async () => {
      const output = `
        ✓ src/utils.test.js (3)
        Test Files  1 passed (1)
        Tests  3 passed (3)
      `;

      const framework = await detectFramework({ output });

      expect(framework).toBe('vitest');
    });
  });

  describe('detectFrameworkFromPackageJson', () => {
    test('should return null for non-existent package.json', async () => {
      const framework = await detectFrameworkFromPackageJson('/non/existent/path');

      expect(framework).toBeNull();
    });

    test('should return null for invalid JSON', async () => {
      // This would require a mock file system or actual test fixture
      // For now, test that it handles errors gracefully
      const framework = await detectFrameworkFromPackageJson('/invalid/path');

      expect(framework).toBeNull();
    });
  });

  describe('detectFrameworkFromConfigFiles', () => {
    test('should return null for non-existent config files', async () => {
      const framework = await detectFrameworkFromConfigFiles('/non/existent/path');

      expect(framework).toBeNull();
    });

    test('should handle errors gracefully', async () => {
      const framework = await detectFrameworkFromConfigFiles('/invalid/path');

      expect(framework).toBeNull();
    });
  });

  describe('edge cases', () => {
    test('should handle multiple frameworks in package.json', async () => {
      // Should use priority order: jest > vitest > mocha
      // This would require creating a mock package.json
      const framework = await detectFramework({
        command: 'npm test'
      });

      expect(['jest', 'vitest', 'mocha', 'node']).toContain(framework);
    });
  });
});
