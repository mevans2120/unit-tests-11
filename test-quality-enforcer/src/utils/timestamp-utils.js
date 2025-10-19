/**
 * Timestamp Utilities - Functions for generating and formatting timestamps
 *
 * Provides consistent timestamp generation for filenames, logging, and state tracking.
 */

/**
 * Get current timestamp in ISO 8601 format
 * @returns {string} ISO timestamp (e.g., "2024-01-15T14:30:22.123Z")
 */
function getCurrentTimestamp() {
  return new Date().toISOString();
}

/**
 * Format timestamp for use in filenames
 * @param {Date|string|number} date - Date object, ISO string, or timestamp
 * @returns {string} Formatted timestamp for filenames (e.g., "20240115-143022")
 */
function formatTimestampForFilename(date = new Date()) {
  const d = new Date(date);

  if (isNaN(d.getTime())) {
    throw new Error('Invalid date provided to formatTimestampForFilename');
  }

  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');

  return `${year}${month}${day}-${hours}${minutes}${seconds}`;
}

/**
 * Format timestamp for human-readable display
 * @param {Date|string|number} date - Date object, ISO string, or timestamp
 * @returns {string} Human-readable timestamp (e.g., "January 15, 2024 2:30:22 PM")
 */
function formatTimestampForDisplay(date = new Date()) {
  const d = new Date(date);

  if (isNaN(d.getTime())) {
    throw new Error('Invalid date provided to formatTimestampForDisplay');
  }

  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: true
  });
}

/**
 * Get elapsed time between two timestamps
 * @param {Date|string|number} startTime - Start time
 * @param {Date|string|number} endTime - End time (default: now)
 * @returns {number} Elapsed time in milliseconds
 */
function getElapsedTime(startTime, endTime = new Date()) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new Error('Invalid date(s) provided to getElapsedTime');
  }

  return end.getTime() - start.getTime();
}

/**
 * Format duration in milliseconds to human-readable string
 * @param {number} milliseconds - Duration in milliseconds
 * @returns {string} Formatted duration (e.g., "2h 30m 15s" or "1.5s" or "250ms")
 */
function formatDuration(milliseconds) {
  if (typeof milliseconds !== 'number' || milliseconds < 0) {
    throw new Error('Duration must be a non-negative number');
  }

  if (milliseconds < 1000) {
    return `${milliseconds}ms`;
  }

  const seconds = milliseconds / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  if (minutes < 60) {
    return remainingSeconds > 0
      ? `${minutes}m ${remainingSeconds}s`
      : `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  let result = `${hours}h`;
  if (remainingMinutes > 0) {
    result += ` ${remainingMinutes}m`;
  }
  if (remainingSeconds > 0 && remainingMinutes === 0) {
    result += ` ${remainingSeconds}s`;
  }

  return result;
}

/**
 * Parse ISO timestamp string to Date object
 * @param {string} isoString - ISO 8601 timestamp string
 * @returns {Date} Date object
 */
function parseTimestamp(isoString) {
  const date = new Date(isoString);

  if (isNaN(date.getTime())) {
    throw new Error(`Invalid ISO timestamp: ${isoString}`);
  }

  return date;
}

/**
 * Check if timestamp is within a certain time range
 * @param {Date|string|number} timestamp - Timestamp to check
 * @param {number} maxAgeMs - Maximum age in milliseconds
 * @returns {boolean} True if timestamp is within range
 */
function isTimestampRecent(timestamp, maxAgeMs) {
  try {
    const elapsed = getElapsedTime(timestamp);
    return elapsed <= maxAgeMs;
  } catch (error) {
    return false;
  }
}

module.exports = {
  getCurrentTimestamp,
  formatTimestampForFilename,
  formatTimestampForDisplay,
  getElapsedTime,
  formatDuration,
  parseTimestamp,
  isTimestampRecent
};
