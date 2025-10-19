#!/usr/bin/env node

/**
 * Command wrapper for hybrid memory bank slash commands
 * Bridges Claude Code slash commands to JavaScript command implementations
 */

const path = require('path');

/**
 * Execute a command
 */
async function executeCommand(commandName, args) {
  try {
    // Load the command module
    const commandPath = path.resolve(__dirname, `../../src/commands/${commandName}.js`);
    const command = require(commandPath);

    // Create context for the command
    const context = {
      workingDirectory: process.cwd(),
      logger: {
        log: console.log,
        info: console.log,
        warn: console.warn,
        error: console.error
      }
    };

    // Parse arguments
    const parsedArgs = {};
    if (args && args.length > 0) {
      parsedArgs.text = args.join(' '); // For note command
      parsedArgs.type = args[0]; // For patterns command
    }

    // Execute the command
    let result;
    if (typeof command === 'function') {
      result = await command(parsedArgs, context);
    } else if (command.execute && typeof command.execute === 'function') {
      result = await command.execute(parsedArgs, context);
    } else {
      throw new Error('Command does not export a valid function');
    }

    // Exit with appropriate code
    process.exit(result.success ? 0 : 1);

  } catch (error) {
    console.error(`Failed to execute command: ${error.message}`);
    process.exit(1);
  }
}

// Get command name and args from command line
const commandName = process.argv[2];
const args = process.argv.slice(3);

if (!commandName) {
  console.error('Usage: node wrapper.js <command-name> [args...]');
  process.exit(1);
}

// Run the command
executeCommand(commandName, args);
