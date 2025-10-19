#!/bin/bash

# Hybrid Memory Bank Plugin Installation Script
# Installs the plugin into any project directory

set -e

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧠 Hybrid Memory Bank Plugin - Installation"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if we're in a valid directory
if [ ! -d ".git" ]; then
    echo "⚠️  Warning: Not in a git repository"
    echo "   The plugin works best in git-tracked projects"
    echo ""
fi

# Check if .claude directory already exists
if [ -d ".claude" ]; then
    echo "⚠️  .claude directory already exists"
    read -p "   Overwrite existing files? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "❌ Installation cancelled"
        exit 1
    fi
fi

echo "📦 Installing plugin files..."

# Get the script's directory (where the plugin files are)
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Copy .claude directory (hooks and settings)
echo "   • Copying .claude directory..."
cp -r "$SCRIPT_DIR/.claude" .

# Copy src directory (plugin implementation)
echo "   • Copying src directory..."
cp -r "$SCRIPT_DIR/src" .

# Copy memory-bank directory (documentation templates)
echo "   • Copying memory-bank directory..."
cp -r "$SCRIPT_DIR/memory-bank" .

# Copy .claude-memory directory (session storage)
echo "   • Copying .claude-memory directory..."
cp -r "$SCRIPT_DIR/.claude-memory" .

# Copy .claude-plugin directory (plugin metadata)
echo "   • Copying .claude-plugin directory..."
cp -r "$SCRIPT_DIR/.claude-plugin" .

# Copy package.json if it doesn't exist, otherwise merge
if [ ! -f "package.json" ]; then
    echo "   • Copying package.json..."
    cp "$SCRIPT_DIR/package.json" .
else
    echo "   ℹ️  package.json already exists - skipping"
    echo "      Install jest manually if needed: npm install -D jest"
fi

# Make hook scripts executable
echo "   • Making hook scripts executable..."
chmod +x .claude/hooks/*.js
chmod +x .claude/commands/wrapper.js

# Add to .gitignore if it exists
if [ -f ".gitignore" ]; then
    if ! grep -q "^\.claude-memory/" ".gitignore"; then
        echo "   • Updating .gitignore..."
        echo "" >> .gitignore
        echo "# Hybrid Memory Bank - automated session storage" >> .gitignore
        echo ".claude-memory/" >> .gitignore
    else
        echo "   ℹ️  .gitignore already configured"
    fi
else
    echo "   • Creating .gitignore..."
    cat > .gitignore << 'EOF'
# Dependencies
node_modules/

# Hybrid Memory Bank - automated session storage
.claude-memory/
EOF
fi

# Install npm dependencies
if [ -f "package.json" ]; then
    echo ""
    echo "📚 Installing npm dependencies..."
    npm install
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Installation Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📋 Next Steps:"
echo ""
echo "1. Enable hooks in Claude Code settings:"
echo "   - Open Claude Code settings"
echo "   - Set \"hooksEnabled\": true"
echo "   - Restart Claude Code"
echo ""
echo "2. Available slash commands:"
echo "   - /memory-show              Display current session"
echo "   - /memory-note <text>       Add context note"
echo "   - /memory-patterns [type]   View learned patterns"
echo "   - /memory-tech-stack        Show tech stack"
echo "   - /memory-end-session       End session with docs"
echo "   - /memory-archive           Quick archive"
echo "   - /memory-list-archives     List past sessions"
echo "   - /memory-clean             Clean expired sessions"
echo "   - /memory-checklist         Show doc checklist"
echo ""
echo "3. Session will auto-initialize on next Claude Code start"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
