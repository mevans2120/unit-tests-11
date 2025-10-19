/**
 * File Utilities - Functions for file operations with error handling
 *
 * Provides safe file reading, writing, backup, and restore operations.
 */

const fs = require('fs').promises;
const path = require('path');
const { getCurrentTimestamp } = require('./timestamp-utils');

/**
 * Check if a file or directory exists
 * @param {string} filePath - Path to check
 * @returns {Promise<boolean>} True if exists, false otherwise
 */
async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Ensure directory exists, creating it if necessary
 * @param {string} dirPath - Directory path
 * @returns {Promise<void>}
 */
async function ensureDirectory(dirPath) {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch (error) {
    throw new Error(`Failed to create directory ${dirPath}: ${error.message}`);
  }
}

/**
 * Read file contents as string
 * @param {string} filePath - Path to file
 * @param {string} encoding - File encoding (default: 'utf8')
 * @returns {Promise<string>} File contents
 */
async function readFile(filePath, encoding = 'utf8') {
  try {
    return await fs.readFile(filePath, encoding);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`File not found: ${filePath}`);
    }
    throw new Error(`Failed to read file ${filePath}: ${error.message}`);
  }
}

/**
 * Read JSON file and parse contents
 * @param {string} filePath - Path to JSON file
 * @returns {Promise<Object>} Parsed JSON object
 */
async function readJsonFile(filePath) {
  try {
    const contents = await readFile(filePath);
    return JSON.parse(contents);
  } catch (error) {
    if (error.message.includes('File not found')) {
      throw error;
    }
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in file ${filePath}: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Write string contents to file
 * @param {string} filePath - Path to file
 * @param {string} content - Content to write
 * @param {string} encoding - File encoding (default: 'utf8')
 * @returns {Promise<void>}
 */
async function writeFile(filePath, content, encoding = 'utf8') {
  try {
    // Ensure parent directory exists
    const dirPath = path.dirname(filePath);
    await ensureDirectory(dirPath);

    await fs.writeFile(filePath, content, encoding);
  } catch (error) {
    throw new Error(`Failed to write file ${filePath}: ${error.message}`);
  }
}

/**
 * Write object to JSON file
 * @param {string} filePath - Path to JSON file
 * @param {Object} data - Data to write
 * @param {boolean} pretty - Pretty-print JSON (default: true)
 * @returns {Promise<void>}
 */
async function writeJsonFile(filePath, data, pretty = true) {
  try {
    const content = pretty
      ? JSON.stringify(data, null, 2)
      : JSON.stringify(data);

    await writeFile(filePath, content);
  } catch (error) {
    throw new Error(`Failed to write JSON file ${filePath}: ${error.message}`);
  }
}

/**
 * Create a backup of a file with timestamp
 * @param {string} filePath - Path to file to backup
 * @returns {Promise<string>} Path to backup file
 */
async function backupFile(filePath) {
  if (!(await fileExists(filePath))) {
    throw new Error(`Cannot backup non-existent file: ${filePath}`);
  }

  try {
    const timestamp = getCurrentTimestamp().replace(/[:.]/g, '-');
    const ext = path.extname(filePath);
    const base = path.basename(filePath, ext);
    const dir = path.dirname(filePath);
    const backupPath = path.join(dir, `${base}.backup-${timestamp}${ext}`);

    await fs.copyFile(filePath, backupPath);
    return backupPath;
  } catch (error) {
    throw new Error(`Failed to backup file ${filePath}: ${error.message}`);
  }
}

/**
 * Restore a file from backup
 * @param {string} backupPath - Path to backup file
 * @param {string} targetPath - Path to restore to
 * @returns {Promise<void>}
 */
async function restoreFile(backupPath, targetPath) {
  if (!(await fileExists(backupPath))) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }

  try {
    await fs.copyFile(backupPath, targetPath);
  } catch (error) {
    throw new Error(`Failed to restore from backup ${backupPath}: ${error.message}`);
  }
}

/**
 * Delete a file
 * @param {string} filePath - Path to file
 * @returns {Promise<boolean>} True if deleted, false if didn't exist
 */
async function deleteFile(filePath) {
  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw new Error(`Failed to delete file ${filePath}: ${error.message}`);
  }
}

/**
 * Get file stats (size, modification time, etc.)
 * @param {string} filePath - Path to file
 * @returns {Promise<Object>} File stats object
 */
async function getFileStats(filePath) {
  try {
    const stats = await fs.stat(filePath);
    return {
      size: stats.size,
      modified: stats.mtime,
      created: stats.birthtime,
      isDirectory: stats.isDirectory(),
      isFile: stats.isFile()
    };
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`File not found: ${filePath}`);
    }
    throw new Error(`Failed to get stats for ${filePath}: ${error.message}`);
  }
}

/**
 * List files in directory
 * @param {string} dirPath - Directory path
 * @param {Object} options - Options
 * @param {boolean} options.recursive - List recursively (default: false)
 * @param {RegExp} options.pattern - Filter by pattern
 * @returns {Promise<string[]>} Array of file paths
 */
async function listFiles(dirPath, options = {}) {
  const { recursive = false, pattern = null } = options;

  try {
    if (!(await fileExists(dirPath))) {
      throw new Error(`Directory not found: ${dirPath}`);
    }

    const stats = await fs.stat(dirPath);
    if (!stats.isDirectory()) {
      throw new Error(`Not a directory: ${dirPath}`);
    }

    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isFile()) {
        if (!pattern || pattern.test(entry.name)) {
          files.push(fullPath);
        }
      } else if (entry.isDirectory() && recursive) {
        const subFiles = await listFiles(fullPath, options);
        files.push(...subFiles);
      }
    }

    return files;
  } catch (error) {
    throw new Error(`Failed to list files in ${dirPath}: ${error.message}`);
  }
}

module.exports = {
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
};
