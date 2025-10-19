# Hybrid Memory Bank Plugin - Complete Setup

This directory contains a **fully functional** installation of the Hybrid Memory Bank plugin with all slash commands properly configured.

## What's Included

This setup includes everything missing from the original plugin repository:

### ✅ Complete Slash Commands

All 9 memory commands with proper `.md` files in `.claude/commands/`:
- `/memory-show` - Display current session state
- `/memory-note <text>` - Add context notes
- `/memory-patterns [type]` - View learned code patterns
- `/memory-tech-stack` - Show project tech stack
- `/memory-end-session` - End session with documentation
- `/memory-archive` - Quick archive without docs
- `/memory-list-archives` - List archived sessions
- `/memory-clean` - Clean expired sessions
- `/memory-checklist` - Show documentation checklist

### ✅ Command Wrapper Infrastructure

- `wrapper.js` - Bridges slash commands to JavaScript implementations
- All commands tested and verified working

### ✅ Installation Script

- `install-memory-bank.sh` - One-command installation for new projects

## Quick Start

### Current Project (Already Installed)

The plugin is already set up. Just ensure hooks are enabled:

1. Open Claude Code settings
2. Set `"hooksEnabled": true`
3. Restart Claude Code

Try it out:
```bash
/memory-show
/memory-note "Working on test quality plugin"
```

### Install in Another Project

From this directory, run:
```bash
./install-memory-bank.sh
```

Or manually copy to another project:
```bash
cp -r .claude /path/to/project/
cp -r src /path/to/project/
cp -r memory-bank /path/to/project/
cp -r .claude-memory /path/to/project/
cp -r .claude-plugin /path/to/project/
cp package.json /path/to/project/
cd /path/to/project && npm install
```

## How It Works

### Architecture

```
.claude/
├── commands/          # Slash command definitions (.md files)
│   ├── wrapper.js     # CLI wrapper for JavaScript commands
│   └── memory-*.md    # Individual command files
├── hooks/             # Hook implementations
│   ├── wrapper.js     # Hook execution wrapper
│   ├── sessionStart.js
│   ├── userPromptSubmit.js
│   └── preToolUse.js
└── settings.json      # Hook registrations

src/
├── commands/          # JavaScript command implementations
│   ├── show.js
│   ├── note.js
│   ├── patterns.js
│   ├── techStack.js
│   ├── endSession.js
│   ├── archive.js
│   ├── listArchives.js
│   ├── clean.js
│   └── checklist.js
├── hooks/             # Hook logic implementations
│   ├── sessionStart.js
│   ├── postToolUse.js
│   └── userPromptSubmit.js
├── lib/               # Core library
│   └── memoryStore.js
└── index.js           # Plugin entry point

memory-bank/           # Git-tracked documentation
├── CURRENT.md         # Current project status
├── progress.md        # Session summaries
├── CHANGELOG.md       # Deployment records
└── ARCHITECTURE.md    # Architecture decisions

.claude-memory/        # Auto-managed session storage (gitignored)
├── sessions/          # Active and archived sessions
├── patterns/          # Learned code patterns
└── tech-stack/        # Technology stack info
```

### Command Execution Flow

1. User types `/memory-show` in Claude Code
2. Claude reads `.claude/commands/memory-show.md`
3. Claude executes: `node .claude/commands/wrapper.js show`
4. Wrapper loads `src/commands/show.js`
5. Command executes with proper context
6. Output displayed to user

### Hook Execution Flow

1. Event occurs (SessionStart, UserPromptSubmit, PreToolUse)
2. `.claude/settings.json` defines which hook to run
3. Hook wrapper in `.claude/hooks/` executes
4. Wrapper loads implementation from `src/hooks/`
5. Hook logic runs and returns result to Claude Code

## Command Reference

### `/memory-show`
Display comprehensive session state.

**Output includes:**
- Session ID and timestamps
- Current task and progress
- Modified files
- Context notes
- Recent changes

### `/memory-note <text>`
Add a context note to remember important information.

**Example:**
```
/memory-note "User wants to implement retry logic for API calls"
```

### `/memory-patterns [type]`
View learned code patterns.

**Optional types:**
- `naming` - Variable/function naming conventions
- `structure` - File and directory organization
- `testing` - Test patterns and practices
- `api` - API design patterns

### `/memory-tech-stack`
Display detected technology stack.

**Shows:**
- Languages
- Frameworks
- Build tools
- Testing frameworks
- Databases
- Cloud services

### `/memory-end-session`
Properly end and archive the current session.

**Process:**
1. Runs endSession command
2. Prompts Claude to update documentation:
   - `memory-bank/CURRENT.md`
   - `memory-bank/progress.md`
   - `memory-bank/CHANGELOG.md`
3. Archives session with complete context

### `/memory-archive`
Quick archive without documentation prompts.

**Use when:**
- You've already updated docs manually
- Quick session switch needed
- No significant changes to document

### `/memory-list-archives`
View all past sessions.

**Output:**
- Session IDs
- Start/end timestamps
- Duration
- Summary (if available)

### `/memory-clean`
Remove expired sessions to save space.

**Removes:**
- Sessions older than expiration threshold (default 24 hours)
- Orphaned session files

### `/memory-checklist`
Show documentation checklist template.

**Displays:**
- Required documentation updates
- Suggested sections to review
- Best practices reminder

## Hook Behavior

### SessionStart Hook
**Triggers:** When Claude Code starts or session begins

**Actions:**
- Creates/initializes directory structure
- Loads or creates new session
- Displays welcome message with session info
- Cleans expired sessions
- Shows memory bank status

### UserPromptSubmit Hook
**Triggers:** Every time you submit a prompt

**Actions:**
- Checks git status for uncommitted changes
- If changes detected:
  - Prompts Claude to update memory bank files
  - Suggests documenting changes in CURRENT.md
- If no changes:
  - Silent (no action required)

### PreToolUse Hook
**Triggers:** Before Bash tool runs git status

**Actions:**
- Gentle reminder about memory bank status
- No blocking or interruption

## Best Practices

### 1. Use Context Notes Liberally
```
/memory-note "Client prefers React hooks over class components"
/memory-note "API rate limit is 100 requests per minute"
/memory-note "Bug #123 is related to timezone handling"
```

### 2. Keep CURRENT.md Up to Date

Update `memory-bank/CURRENT.md` as you work:
- Active tasks
- Recent changes
- Next steps
- Known issues

### 3. Document Sessions in progress.md

Before `/memory-end-session`, update `memory-bank/progress.md`:
- What was accomplished
- Challenges faced
- Decisions made

### 4. End Sessions Properly

Always use `/memory-end-session` instead of `/memory-archive` to ensure documentation is current.

### 5. Review Patterns Periodically

Use `/memory-patterns` to see what Claude has learned about your codebase and verify it's accurate.

## Troubleshooting

### Commands Not Working

**Problem:** Typing `/memory-show` does nothing

**Solutions:**
1. Check if hooks are enabled in Claude Code settings
2. Verify `.claude/commands/` directory exists
3. Restart Claude Code
4. Check file permissions on wrapper.js

### Hook Not Triggering

**Problem:** SessionStart hook doesn't run

**Solutions:**
1. Verify `hooksEnabled: true` in settings
2. Check `.claude/settings.json` exists
3. Verify hook scripts are executable: `chmod +x .claude/hooks/*.js`
4. Check for errors in hook output

### Session Not Persisting

**Problem:** Session resets between restarts

**Solutions:**
1. Check `.claude-memory/` directory exists
2. Verify write permissions
3. Check disk space
4. Review error logs

## Contributing Back to the Plugin

This setup includes improvements over the original plugin:

1. **Complete slash commands** - All 9 commands with .md files
2. **Command wrapper** - Bridges slash commands to JS implementations
3. **Installation script** - Easy setup for new projects
4. **Full testing** - All commands verified working
5. **Comprehensive documentation** - This README and CLAUDE.md updates

Consider contributing these improvements to https://github.com/mevans2120/hybrid-memory-bank-plugin

## Files Summary

**Essential Files:**
- `.claude/commands/*.md` - Slash command definitions (9 files)
- `.claude/commands/wrapper.js` - Command execution wrapper
- `.claude/hooks/*.js` - Hook execution wrappers
- `src/commands/*.js` - Command implementations
- `src/lib/memoryStore.js` - Core memory management
- `install-memory-bank.sh` - Installation script

**Documentation:**
- `MEMORY_BANK_README.md` - This file
- `CLAUDE.md` - Updated with memory bank section
- `memory-bank/*.md` - Project documentation templates

**Configuration:**
- `.claude/settings.json` - Hook registrations
- `package.json` - Dependencies
- `.gitignore` - Excludes .claude-memory/

## License

MIT License (same as original plugin)

## Credits

- Original Plugin: Michael Evans (https://github.com/mevans2120/hybrid-memory-bank-plugin)
- Slash Commands & Setup: Added to complete the plugin implementation
