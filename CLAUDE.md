# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This repository contains the **specification** for a Claude Code plugin called "Test Quality Enforcer" (version 1.0.0). This is a design document, not an implementation. The plugin is designed to ensure JavaScript test suites achieve 100% passing rates through automated fixing and quality analysis.

## Key Concepts

### Plugin Architecture
- **Hook Type**: Post-tool-use hook that intercepts test executions
- **Target Language**: JavaScript (Jest, Vitest, Mocha)
- **Core Workflow**: Detect test execution → Fix failing tests (max 3 attempts) → Generate quality report

### Three-Phase Workflow

1. **Phase 1: Test Execution Monitoring**
   - Detects test runs via command patterns (`npm test`, `npx jest`, etc.)
   - Parses test output to identify failures with file paths, test names, errors, and stack traces

2. **Phase 2: Fix Cycle** (Max 3 attempts per failing test)
   - Attempt 1: Direct fix (assertions, timing, mocks, snapshots)
   - Attempt 2: Deep analysis + categorized fix (flakiness, implementation details, duplicates)
   - Attempt 3: Last resort fix or flag as "problematic" for removal

3. **Phase 3: Quality Evaluation**
   - Generates comprehensive report once 100% pass rate is achieved
   - Evaluates 6 quality dimensions (see below)

### Quality Evaluation Criteria (6 Dimensions)

Each dimension receives a grade (A/B/C/D/F) with specific scoring thresholds:

1. **Code Coverage**: Lines, branches, functions, statements (Excellent: >90%, Good: 80-90%, Fair: 70-80%)
2. **Test Independence/Isolation**: Tests can run in any order, no shared mutable state
3. **Assertion Quality**: Specific vs generic assertions, meaningful vs weak
4. **Edge Case Coverage**: Boundary values, null/undefined, error conditions (Excellent: comprehensive, Good: >80%)
5. **Test Maintainability**: Naming, focus, organization, length, DRY principles
6. **Performance**: Suite execution time, slow tests (Excellent: <5s total, <100ms avg)

### State Management

The plugin tracks state across fix attempts in this structure:
```javascript
{
  testAttempts: {
    "test-file-path::test-name": {
      attempts: 0,
      lastError: "...",
      fixHistory: ["fix1", "fix2"],
      status: "fixing" | "fixed" | "problematic"
    }
  }
}
```

## Report Structure

Generated reports follow the pattern: `test-quality-report-[timestamp].md`

Report sections (in order):
1. Executive Summary with overall grade (A-F)
2. Fix Summary: Tests fixed during the cycle
3. Tests Recommended for Removal: Problematic tests with detailed justification (reason category, evidence, recommendation, impact analysis)
4. Quality Analysis: All 6 dimensions with grades, metrics, and recommendations
5. Action Items: Prioritized by High/Medium/Low
6. Conclusion: Summary and next steps

## Configuration

Plugin configuration is stored in `.claudecode/test-quality-enforcer.json`:
- `maxAttemptsPerTest`: Default 3
- `coverageThresholds`: Lines/branches/functions/statements (default 80%)
- `performanceThresholds`: Max suite time (30s), max test time (1000ms), avg test time (250ms)
- `excludePatterns`: Integration/E2E tests to exclude
- `autoFix`: Enable/disable automatic fixing

## Critical Implementation Considerations

### Test Detection Patterns
Monitor commands containing: `npm test`, `yarn test`, `pnpm test`, `npx jest`, `npx vitest`, `node --test`, or test file patterns (`*.test.js`, `*.spec.js`, `*.test.ts`, `*.spec.ts`)

### Edge Cases to Handle
1. **Intentionally failing tests**: Detect via naming conventions or comments
2. **Flaky tests**: Track consistency across multiple runs
3. **Environment-dependent tests**: OS, timezone, locale dependencies
4. **Long-running tests**: Integration/E2E tests need different handling

### JavaScript-Specific Considerations
- Framework detection via `package.json`
- Coverage integration: NYC, c8, or framework built-in
- Async handling: async/await, promises, callbacks
- Mock library support: Jest mocks, Sinon
- Snapshot testing: Handle updates appropriately

## Success Criteria

The plugin implementation should achieve:
1. Test suite reaches 100% pass rate
2. Fixes don't break other tests
3. Problematic tests accurately identified
4. Quality reports provide actionable insights
5. No false positives or unnecessary changes

## Future Enhancements (Noted in Spec)

- Multi-language support (Python, TypeScript)
- AI-powered test generation for uncovered code
- CI/CD pipeline integration
- Historical quality tracking
- Automated pull request creation for fixes
- Interactive mode for user confirmation during fixes

---

# Hybrid Memory Bank Plugin

This project also has the **Hybrid Memory Bank Plugin** installed, which provides persistent project context and session management across Claude Code sessions.

## Memory Bank Structure

**`.claude-memory/`** (auto-managed, gitignored):
- Session state and archives
- Learned code patterns
- Project tech stack information

**`memory-bank/`** (git-tracked documentation):
- `CURRENT.md` - Current project status and active tasks
- `progress.md` - Session summaries and work completed
- `CHANGELOG.md` - Deployment records and significant changes
- `ARCHITECTURE.md` - Architecture decisions and design patterns

## Available Slash Commands

All memory commands are prefixed with `/memory-`:

| Command | Purpose |
|---------|---------|
| `/memory-show` | Display current session state including tasks, files, notes |
| `/memory-note <text>` | Add a context note to the current session |
| `/memory-patterns [type]` | View learned code patterns from past sessions |
| `/memory-tech-stack` | Show project's technology stack |
| `/memory-end-session` | End session and archive with documentation updates |
| `/memory-archive` | Quick archive without documentation (use sparingly) |
| `/memory-list-archives` | List all archived sessions |
| `/memory-clean` | Remove expired sessions |
| `/memory-checklist` | Show documentation checklist before session end |

## Hooks Behavior

The plugin has three hooks that run automatically (if `hooksEnabled: true` in settings):

1. **SessionStart Hook**: Initializes directories, creates template files, cleans expired sessions
2. **UserPromptSubmit Hook**: Monitors git status on every prompt, instructs Claude to update memory when changes detected
3. **PreToolUse Hook**: Provides reminders when running git status commands

## Best Practices

1. **Add Context Notes**: Use `/memory-note` to capture important decisions or context as you work
2. **Update Documentation**: Before ending a session, update `memory-bank/CURRENT.md` and `memory-bank/progress.md`
3. **End Sessions Properly**: Use `/memory-end-session` to archive with full documentation
4. **Review Patterns**: Periodically check `/memory-patterns` to see what Claude has learned about the codebase

## Memory Bank Files to Update

When working on features, keep these files current:

- **CURRENT.md**: Active tasks, recent changes, next steps
- **progress.md**: What was accomplished in this session
- **CHANGELOG.md**: Significant deployments or milestone changes
- **ARCHITECTURE.md**: New architectural patterns or decisions
