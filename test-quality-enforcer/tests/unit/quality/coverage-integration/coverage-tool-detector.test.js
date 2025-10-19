/**
 * Unit tests for coverage tool detector
 */

const {
  detectCoverageTools,
  getCoverageReportPath,
  getCoverageSummaryPath,
  COVERAGE_TOOLS
} = require('../../../../src/quality/coverage-integration/coverage-tool-detector');
const { writeJsonFile, deleteFile, ensureDirectory } = require('../../../../src/utils/file-utils');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');

describe('Coverage Tool Detector', () => {
  let tempDir;

  beforeEach(async () => {
    // Create temp directory for tests
    tempDir = path.join(os.tmpdir(), `test-quality-enforcer-${uuidv4()}`);
    await ensureDirectory(tempDir);
  });

  afterEach(async () => {
    // Cleanup temp files
    try {
      const fs = require('fs').promises;
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('detectCoverageTools', () => {
    test('should detect Jest from package.json dependencies', async () => {
      const packageJson = {
        name: 'test-project',
        devDependencies: {
          jest: '^29.0.0'
        }
      };

      await writeJsonFile(path.join(tempDir, 'package.json'), packageJson);

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.jest).toBe(true);
      expect(result.primaryTool).toBe(COVERAGE_TOOLS.JEST);
      expect(result.hasAnyCoverage).toBe(true);
    });

    test('should detect NYC from package.json', async () => {
      const packageJson = {
        name: 'test-project',
        devDependencies: {
          nyc: '^15.0.0'
        }
      };

      await writeJsonFile(path.join(tempDir, 'package.json'), packageJson);

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.nyc).toBe(true);
      expect(result.primaryTool).toBe(COVERAGE_TOOLS.NYC);
    });

    test('should detect c8 from package.json', async () => {
      const packageJson = {
        name: 'test-project',
        devDependencies: {
          c8: '^8.0.0'
        }
      };

      await writeJsonFile(path.join(tempDir, 'package.json'), packageJson);

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.c8).toBe(true);
      expect(result.primaryTool).toBe(COVERAGE_TOOLS.C8);
    });

    test('should detect Vitest from package.json', async () => {
      const packageJson = {
        name: 'test-project',
        devDependencies: {
          vitest: '^1.0.0'
        }
      };

      await writeJsonFile(path.join(tempDir, 'package.json'), packageJson);

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.vitest).toBe(true);
      expect(result.primaryTool).toBe(COVERAGE_TOOLS.VITEST);
    });

    test('should prioritize Jest over other tools', async () => {
      const packageJson = {
        name: 'test-project',
        devDependencies: {
          jest: '^29.0.0',
          nyc: '^15.0.0',
          c8: '^8.0.0'
        }
      };

      await writeJsonFile(path.join(tempDir, 'package.json'), packageJson);

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.jest).toBe(true);
      expect(result.detected.nyc).toBe(true);
      expect(result.detected.c8).toBe(true);
      expect(result.primaryTool).toBe(COVERAGE_TOOLS.JEST);
    });

    test('should return NONE when no tools detected', async () => {
      const packageJson = {
        name: 'test-project',
        devDependencies: {}
      };

      await writeJsonFile(path.join(tempDir, 'package.json'), packageJson);

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.jest).toBe(false);
      expect(result.detected.nyc).toBe(false);
      expect(result.detected.c8).toBe(false);
      expect(result.detected.vitest).toBe(false);
      expect(result.primaryTool).toBe(COVERAGE_TOOLS.NONE);
      expect(result.hasAnyCoverage).toBe(false);
    });

    test('should detect Jest from jest.config.js', async () => {
      const fs = require('fs').promises;
      const configPath = path.join(tempDir, 'jest.config.js');
      await fs.writeFile(configPath, 'module.exports = {};');

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.jest).toBe(true);
    });

    test('should detect NYC from .nycrc', async () => {
      await writeJsonFile(path.join(tempDir, '.nycrc'), {
        'check-coverage': true
      });

      const result = await detectCoverageTools(tempDir);

      expect(result.detected.nyc).toBe(true);
    });
  });

  describe('getCoverageReportPath', () => {
    test('should return correct path for Jest', () => {
      const reportPath = getCoverageReportPath(COVERAGE_TOOLS.JEST, tempDir);
      expect(reportPath).toBe(path.join(tempDir, 'coverage/coverage-final.json'));
    });

    test('should return correct path for NYC', () => {
      const reportPath = getCoverageReportPath(COVERAGE_TOOLS.NYC, tempDir);
      expect(reportPath).toBe(path.join(tempDir, 'coverage/coverage-final.json'));
    });

    test('should return correct path for c8', () => {
      const reportPath = getCoverageReportPath(COVERAGE_TOOLS.C8, tempDir);
      expect(reportPath).toBe(path.join(tempDir, 'coverage/coverage-final.json'));
    });

    test('should return null for unknown tool', () => {
      const reportPath = getCoverageReportPath('unknown', tempDir);
      expect(reportPath).toBeNull();
    });
  });

  describe('getCoverageSummaryPath', () => {
    test('should return correct summary path for all tools', () => {
      const jestPath = getCoverageSummaryPath(COVERAGE_TOOLS.JEST, tempDir);
      const nycPath = getCoverageSummaryPath(COVERAGE_TOOLS.NYC, tempDir);
      const c8Path = getCoverageSummaryPath(COVERAGE_TOOLS.C8, tempDir);

      expect(jestPath).toBe(path.join(tempDir, 'coverage/coverage-summary.json'));
      expect(nycPath).toBe(path.join(tempDir, 'coverage/coverage-summary.json'));
      expect(c8Path).toBe(path.join(tempDir, 'coverage/coverage-summary.json'));
    });

    test('should return null for unknown tool', () => {
      const summaryPath = getCoverageSummaryPath('unknown', tempDir);
      expect(summaryPath).toBeNull();
    });
  });

  describe('COVERAGE_TOOLS', () => {
    test('should have all expected tool types', () => {
      expect(COVERAGE_TOOLS.NYC).toBe('nyc');
      expect(COVERAGE_TOOLS.C8).toBe('c8');
      expect(COVERAGE_TOOLS.JEST).toBe('jest');
      expect(COVERAGE_TOOLS.VITEST).toBe('vitest');
      expect(COVERAGE_TOOLS.NONE).toBe('none');
    });
  });
});
