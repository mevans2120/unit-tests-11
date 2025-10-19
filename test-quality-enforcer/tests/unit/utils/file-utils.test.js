/**
 * Unit tests for File Utilities
 */

const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const {
  fileExists,
  ensureDirectory,
  readFile,
  readJsonFile,
  writeFile,
  writeJsonFile,
  backupFile,
  restoreFile,
  deleteFile,
  getFileStats,
  listFiles
} = require('../../../src/utils/file-utils');

describe('File Utils', () => {
  let tempDir;

  beforeEach(async () => {
    // Create a temporary directory for tests
    tempDir = path.join(os.tmpdir(), `test-quality-enforcer-${Date.now()}`);
    await fs.mkdir(tempDir, { recursive: true });
  });

  afterEach(async () => {
    // Clean up temporary directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('fileExists', () => {
    test('should return true for existing file', async () => {
      const filePath = path.join(tempDir, 'test.txt');
      await fs.writeFile(filePath, 'content');
      const exists = await fileExists(filePath);
      expect(exists).toBe(true);
    });

    test('should return false for non-existing file', async () => {
      const filePath = path.join(tempDir, 'nonexistent.txt');
      const exists = await fileExists(filePath);
      expect(exists).toBe(false);
    });

    test('should return true for existing directory', async () => {
      const exists = await fileExists(tempDir);
      expect(exists).toBe(true);
    });
  });

  describe('ensureDirectory', () => {
    test('should create directory if it does not exist', async () => {
      const dirPath = path.join(tempDir, 'new-dir');
      await ensureDirectory(dirPath);
      const exists = await fileExists(dirPath);
      expect(exists).toBe(true);
    });

    test('should create nested directories', async () => {
      const dirPath = path.join(tempDir, 'a', 'b', 'c');
      await ensureDirectory(dirPath);
      const exists = await fileExists(dirPath);
      expect(exists).toBe(true);
    });

    test('should not fail if directory already exists', async () => {
      const dirPath = path.join(tempDir, 'existing');
      await fs.mkdir(dirPath);
      await expect(ensureDirectory(dirPath)).resolves.not.toThrow();
    });
  });

  describe('readFile', () => {
    test('should read file contents', async () => {
      const filePath = path.join(tempDir, 'test.txt');
      await fs.writeFile(filePath, 'test content');
      const content = await readFile(filePath);
      expect(content).toBe('test content');
    });

    test('should throw error for non-existent file', async () => {
      const filePath = path.join(tempDir, 'nonexistent.txt');
      await expect(readFile(filePath)).rejects.toThrow('File not found');
    });

    test('should handle different encodings', async () => {
      const filePath = path.join(tempDir, 'test.txt');
      await fs.writeFile(filePath, 'test', 'utf8');
      const content = await readFile(filePath, 'utf8');
      expect(content).toBe('test');
    });
  });

  describe('readJsonFile', () => {
    test('should read and parse JSON file', async () => {
      const filePath = path.join(tempDir, 'test.json');
      const data = { key: 'value', number: 42 };
      await fs.writeFile(filePath, JSON.stringify(data));
      const result = await readJsonFile(filePath);
      expect(result).toEqual(data);
    });

    test('should throw error for non-existent file', async () => {
      const filePath = path.join(tempDir, 'nonexistent.json');
      await expect(readJsonFile(filePath)).rejects.toThrow('File not found');
    });

    test('should throw error for invalid JSON', async () => {
      const filePath = path.join(tempDir, 'invalid.json');
      await fs.writeFile(filePath, 'not valid json');
      await expect(readJsonFile(filePath)).rejects.toThrow('Invalid JSON');
    });
  });

  describe('writeFile', () => {
    test('should write file contents', async () => {
      const filePath = path.join(tempDir, 'output.txt');
      await writeFile(filePath, 'test content');
      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toBe('test content');
    });

    test('should create parent directories', async () => {
      const filePath = path.join(tempDir, 'nested', 'dir', 'file.txt');
      await writeFile(filePath, 'content');
      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toBe('content');
    });

    test('should overwrite existing file', async () => {
      const filePath = path.join(tempDir, 'overwrite.txt');
      await fs.writeFile(filePath, 'old content');
      await writeFile(filePath, 'new content');
      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toBe('new content');
    });
  });

  describe('writeJsonFile', () => {
    test('should write JSON file with pretty formatting', async () => {
      const filePath = path.join(tempDir, 'output.json');
      const data = { key: 'value', number: 42 };
      await writeJsonFile(filePath, data);
      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toContain('{\n');
      expect(JSON.parse(content)).toEqual(data);
    });

    test('should write JSON file without pretty formatting', async () => {
      const filePath = path.join(tempDir, 'compact.json');
      const data = { key: 'value' };
      await writeJsonFile(filePath, data, false);
      const content = await fs.readFile(filePath, 'utf8');
      expect(content).toBe('{"key":"value"}');
    });

    test('should create parent directories', async () => {
      const filePath = path.join(tempDir, 'nested', 'data.json');
      await writeJsonFile(filePath, { test: true });
      const exists = await fileExists(filePath);
      expect(exists).toBe(true);
    });
  });

  describe('backupFile', () => {
    test('should create backup of file', async () => {
      const filePath = path.join(tempDir, 'original.txt');
      await fs.writeFile(filePath, 'original content');
      const backupPath = await backupFile(filePath);

      expect(await fileExists(backupPath)).toBe(true);
      const backupContent = await fs.readFile(backupPath, 'utf8');
      expect(backupContent).toBe('original content');
    });

    test('should include timestamp in backup filename', async () => {
      const filePath = path.join(tempDir, 'file.txt');
      await fs.writeFile(filePath, 'content');
      const backupPath = await backupFile(filePath);

      expect(backupPath).toContain('file.backup-');
      expect(path.extname(backupPath)).toBe('.txt');
    });

    test('should throw error for non-existent file', async () => {
      const filePath = path.join(tempDir, 'nonexistent.txt');
      await expect(backupFile(filePath)).rejects.toThrow('Cannot backup non-existent file');
    });

    test('should preserve file extension', async () => {
      const filePath = path.join(tempDir, 'data.json');
      await fs.writeFile(filePath, '{}');
      const backupPath = await backupFile(filePath);
      expect(path.extname(backupPath)).toBe('.json');
    });
  });

  describe('restoreFile', () => {
    test('should restore file from backup', async () => {
      const originalPath = path.join(tempDir, 'original.txt');
      const backupPath = path.join(tempDir, 'backup.txt');

      await fs.writeFile(backupPath, 'backup content');
      await restoreFile(backupPath, originalPath);

      const content = await fs.readFile(originalPath, 'utf8');
      expect(content).toBe('backup content');
    });

    test('should throw error if backup does not exist', async () => {
      const backupPath = path.join(tempDir, 'nonexistent-backup.txt');
      const targetPath = path.join(tempDir, 'target.txt');

      await expect(restoreFile(backupPath, targetPath)).rejects.toThrow('Backup file not found');
    });

    test('should overwrite existing target file', async () => {
      const backupPath = path.join(tempDir, 'backup.txt');
      const targetPath = path.join(tempDir, 'target.txt');

      await fs.writeFile(backupPath, 'backup content');
      await fs.writeFile(targetPath, 'old content');
      await restoreFile(backupPath, targetPath);

      const content = await fs.readFile(targetPath, 'utf8');
      expect(content).toBe('backup content');
    });
  });

  describe('deleteFile', () => {
    test('should delete existing file', async () => {
      const filePath = path.join(tempDir, 'delete-me.txt');
      await fs.writeFile(filePath, 'content');
      const result = await deleteFile(filePath);

      expect(result).toBe(true);
      expect(await fileExists(filePath)).toBe(false);
    });

    test('should return false for non-existent file', async () => {
      const filePath = path.join(tempDir, 'nonexistent.txt');
      const result = await deleteFile(filePath);
      expect(result).toBe(false);
    });
  });

  describe('getFileStats', () => {
    test('should return file stats', async () => {
      const filePath = path.join(tempDir, 'stats.txt');
      await fs.writeFile(filePath, 'test content');
      const stats = await getFileStats(filePath);

      expect(stats).toHaveProperty('size');
      expect(stats).toHaveProperty('modified');
      expect(stats).toHaveProperty('created');
      expect(stats).toHaveProperty('isDirectory');
      expect(stats).toHaveProperty('isFile');
      expect(stats.isFile).toBe(true);
      expect(stats.isDirectory).toBe(false);
    });

    test('should return correct size', async () => {
      const filePath = path.join(tempDir, 'sized.txt');
      const content = 'test content';
      await fs.writeFile(filePath, content);
      const stats = await getFileStats(filePath);

      expect(stats.size).toBe(Buffer.byteLength(content));
    });

    test('should identify directories', async () => {
      const dirPath = path.join(tempDir, 'subdir');
      await fs.mkdir(dirPath);
      const stats = await getFileStats(dirPath);

      expect(stats.isDirectory).toBe(true);
      expect(stats.isFile).toBe(false);
    });

    test('should throw error for non-existent file', async () => {
      const filePath = path.join(tempDir, 'nonexistent.txt');
      await expect(getFileStats(filePath)).rejects.toThrow('File not found');
    });
  });

  describe('listFiles', () => {
    beforeEach(async () => {
      // Create test file structure
      await fs.writeFile(path.join(tempDir, 'file1.txt'), '');
      await fs.writeFile(path.join(tempDir, 'file2.js'), '');
      await fs.mkdir(path.join(tempDir, 'subdir'));
      await fs.writeFile(path.join(tempDir, 'subdir', 'file3.txt'), '');
    });

    test('should list files in directory', async () => {
      const files = await listFiles(tempDir);
      expect(files.length).toBeGreaterThanOrEqual(2);
      expect(files.some(f => f.endsWith('file1.txt'))).toBe(true);
      expect(files.some(f => f.endsWith('file2.js'))).toBe(true);
    });

    test('should list files recursively', async () => {
      const files = await listFiles(tempDir, { recursive: true });
      expect(files.some(f => f.endsWith('file3.txt'))).toBe(true);
    });

    test('should filter by pattern', async () => {
      const files = await listFiles(tempDir, { pattern: /\.txt$/ });
      expect(files.every(f => f.endsWith('.txt'))).toBe(true);
      expect(files.some(f => f.endsWith('.js'))).toBe(false);
    });

    test('should throw error for non-existent directory', async () => {
      const dirPath = path.join(tempDir, 'nonexistent');
      await expect(listFiles(dirPath)).rejects.toThrow('Directory not found');
    });

    test('should throw error if path is not a directory', async () => {
      const filePath = path.join(tempDir, 'file1.txt');
      await expect(listFiles(filePath)).rejects.toThrow('Not a directory');
    });
  });
});
