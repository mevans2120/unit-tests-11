# Test Quality Enforcer - Phase 1: Core Infrastructure

This is the Phase 1 implementation of the Test Quality Enforcer plugin for Claude Code. The plugin ensures JavaScript test suites achieve 100% passing rates through automated fixing and quality analysis.

## Phase 1 Status: COMPLETE ✅

Phase 1 implements the core infrastructure components required for the plugin:

- **Configuration Manager**: Load, validate, and manage plugin configuration
- **State Manager**: Persist and track test fix attempts across runs
- **Logging System**: Structured logging with multiple log levels
- **Utility Functions**: File operations, timestamp handling, test identifiers, and validation

## Test Coverage

All components have comprehensive unit tests with 93.36% overall coverage:

```
File                 | % Stmts | % Branch | % Funcs | % Lines
---------------------|---------|----------|---------|--------
All files            |   93.36 |    90.52 |     100 |   93.34
 core                |   88.72 |    78.94 |     100 |   88.72
  config-manager.js  |   96.51 |       96 |     100 |   96.51
  state-manager.js   |   83.05 |    72.85 |     100 |   83.05
 utils               |   96.76 |    96.31 |     100 |   96.75
  file-utils.js      |   88.75 |    88.88 |     100 |   88.75
  logger.js          |     100 |    92.59 |     100 |     100
  test-identifier.js |     100 |      100 |     100 |     100
  timestamp-utils.js |     100 |      100 |     100 |     100
  validation.js      |     100 |    98.07 |     100 |     100
```

## Installation

```bash
npm install
```

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Project Structure

```
test-quality-enforcer/
├── config/
│   ├── default-config.json      # Default plugin configuration
│   └── schema.json              # JSON schema for validation
├── src/
│   ├── core/
│   │   ├── config-manager.js    # Configuration management
│   │   └── state-manager.js     # State persistence
│   └── utils/
│       ├── file-utils.js        # File operations
│       ├── logger.js            # Logging system
│       ├── test-identifier.js   # Test ID utilities
│       ├── timestamp-utils.js   # Timestamp handling
│       └── validation.js        # Data validation
└── tests/
    └── unit/
        ├── core/                # Core module tests
        └── utils/               # Utility tests
```

## Core Components

### Configuration Manager

Loads and validates plugin configuration from `.claudecode/test-quality-enforcer.json`:

```javascript
const { ConfigManager } = require('./src/core/config-manager');

const manager = new ConfigManager();
await manager.loadConfig('/path/to/project');

const config = manager.getConfig();
const maxAttempts = manager.getMaxAttemptsPerTest(); // 3
const isEnabled = manager.isEnabled(); // true
```

### State Manager

Tracks test fix attempts and problematic tests:

```javascript
const { StateManager } = require('./src/core/state-manager');

const manager = new StateManager();
await manager.loadState('/path/to/project');

// Track fix attempt
await manager.addFixAttempt('file.js::test name', {
  type: 'assertion',
  description: 'Fixed assertion mismatch',
  success: true
});

// Mark test as fixed or problematic
await manager.markTestFixed('file.js::test name');
await manager.markTestProblematic('file.js::flaky test', {
  category: 'flaky',
  evidence: ['Failed 3 times with timing issues'],
  recommendation: 'Remove test'
});
```

### Logger

Structured logging with multiple levels:

```javascript
const { Logger } = require('./src/utils/logger');

const logger = new Logger({ verbose: true });

logger.debug('Debug message', { details: 'extra info' });
logger.info('Info message');
logger.warn('Warning message');
logger.error('Error message', { error: err });
```

### Utilities

#### File Operations
```javascript
const fileUtils = require('./src/utils/file-utils');

await fileUtils.readJsonFile('config.json');
await fileUtils.writeJsonFile('output.json', data);
await fileUtils.backupFile('important.txt');
```

#### Test Identifiers
```javascript
const { generateTestId, parseTestId } = require('./src/utils/test-identifier');

const id = generateTestId('src/utils.test.js', 'should handle null');
// => "src/utils.test.js::should handle null"

const { filePath, testName } = parseTestId(id);
```

#### Timestamps
```javascript
const timestamps = require('./src/utils/timestamp-utils');

const now = timestamps.getCurrentTimestamp();
const filename = timestamps.formatTimestampForFilename(now);
const duration = timestamps.formatDuration(5000); // "5.0s"
```

## Configuration Schema

Default configuration (`config/default-config.json`):

```json
{
  "enabled": true,
  "maxAttemptsPerTest": 3,
  "coverageThresholds": {
    "lines": 80,
    "branches": 80,
    "functions": 80,
    "statements": 80
  },
  "performanceThresholds": {
    "maxSuiteTime": 30000,
    "maxTestTime": 1000,
    "avgTestTime": 250
  },
  "excludePatterns": [
    "**/*.integration.test.js",
    "**/*.e2e.test.js"
  ],
  "reportPath": "./test-reports",
  "autoFix": true,
  "verboseLogging": false
}
```

## State Structure

State is persisted to `.claudecode/test-quality-enforcer-state.json`:

```json
{
  "version": "1.0.0",
  "sessionId": "uuid",
  "startTime": "2024-01-15T14:30:22Z",
  "totalTestRuns": 5,
  "testAttempts": {
    "file.js::test name": {
      "attempts": 2,
      "lastError": "Expected true, got false",
      "fixHistory": [
        {
          "attempt": 1,
          "type": "assertion",
          "description": "Fixed assertion",
          "success": false,
          "timestamp": "2024-01-15T14:30:25Z",
          "duration": 1500
        }
      ],
      "status": "fixing",
      "firstAttemptTime": "2024-01-15T14:30:25Z",
      "lastAttemptTime": "2024-01-15T14:31:10Z"
    }
  },
  "problematicTests": []
}
```

## Next Steps

Phase 2 will implement:
- Test detection and output parsing
- Framework detection (Jest, Vitest, Mocha)
- Test output parsers for each framework
- Integration with the configuration and state systems

## License

MIT
