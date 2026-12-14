/** @module cli/installers/help-emit-source - the help blocks as source literals and the command file shape */

import { buildHelpSurface } from "./_help-surface.js";

/**
 * The shape the opencode renderer writes: the description line, then the body.
 *
 * The plugin parses the files it registers, so the shape lives here, next to the
 * generator, and the test that pins it renders a real file through the same
 * renderer the sync uses.
 */
export const COMMAND_FILE_SHAPE = /^---\ndescription: (.*)\n---\n([\s\S]*)$/u;

/**
 * The help blocks as a JSON literal for the generated sources.
 *
 * @returns {string}
 */
export function helpMapSource() {
  const entries = buildHelpSurface().map((entry) => `  ${JSON.stringify(entry.name)}: ${JSON.stringify(entry.text)},`);

  return `{\n${entries.join("\n")}\n}`;
}

/**
 * The `command  description` list shown when no command is named.
 *
 * @returns {string}
 */
export function commandListSource() {
  const lines = buildHelpSurface().map((entry) => `  /${entry.name}  ${entry.description}`);

  return JSON.stringify(`rule-mcp commands:\n\n${lines.join("\n")}\n\nRun /rule-help <command> for one command's usage.`);
}
