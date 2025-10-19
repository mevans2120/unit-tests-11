---
description: Archive current session and update memory bank documentation
allowed-tools: [Bash, Read, Edit]
---

End the current memory bank session with proper documentation updates:

1. First, run: `node .claude/commands/wrapper.js endSession`
2. Then update the memory bank documentation files:
   - Update `memory-bank/CHANGELOG.md` with session summary
   - Update `memory-bank/progress.md` with completed work
   - Update `memory-bank/CURRENT.md` with current state
3. Archive the session with all changes documented
