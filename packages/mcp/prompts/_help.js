/** The generic `/rule-mcp-* help` machinery: trigger tokens, examples, the usage block. */
import { PROMPT_EXAMPLES } from "./_defs.data.js";
import { activeRoles, parsePersonaCommand } from "../core/review/roles/index.js";

/** Tokens that trigger the generic per-prompt help message. */
export const HELP_TOKENS = new Set(["help", "--help", "-h"]);

/**
 * Invocation examples for the help block. Area/workflow prompts carry
 * hand-written examples; a persona prompt (`/rule-persona-<role>`) gets one
 * generated set showing how the request slots into the command and how naming
 * a review or a plan deepens the run.
 *
 * @param {string} name
 * @returns {string[]}
 */
export function promptExamples(name) {
  const hand = PROMPT_EXAMPLES[name];

  if (hand) {
    return hand;
  }

  const persona = parsePersonaCommand(name);

  if (!persona) {
    return [];
  }

  return [`/${name} help`, `/${name} the /rule-handoff commit flow`, `/${name} review the new checkout page`, `/${name} plan the SSE daemon auth fix`];
}

/** A boxed table in a code fence: chat keeps the columns aligned, and it is not a markdown table. */
function personaTable() {
  const header = ["Persona", "Role"];
  const entries = [header, ...activeRoles().map((role) => [role.id, role.role])];
  const widths = [0, 1].map((column) => Math.max(...entries.map((row) => row[column].length)));
  const border = (left, middle, right) => `${left}${widths.map((width) => "─".repeat(width + 4)).join(middle)}${right}`;
  const cell = (text, width, center) => {
    const pad = width + 4 - text.length;
    const left = center ? Math.floor(pad / 2) : 2;

    return `${" ".repeat(left)}${text}${" ".repeat(pad - left)}`;
  };
  const line = (row, center) => `│${row.map((text, index) => cell(text, widths[index], center)).join("│")}│`;

  return ["```", border("┌", "┬", "┐"), line(header, true), border("├", "┼", "┤"), ...entries.slice(1).map((row) => line(row, false)), border("└", "┴", "┘"), "```"];
}

/**
 * The first line of every help block.
 *
 * It names the surface and the command, so a block pasted into a chat is not
 * mistaken for the answer of the task the command runs.
 *
 * @param {string} name
 * @returns {string}
 */
export function helpHeading(name) {
  return `RuleMCP Help: command \`/${name}\``;
}

/**
 * Build the generic `/rule-mcp-* help` message for a prompt definition.
 *
 * @param {string} name - prompt name
 * @param {{ description: string, arguments: Array<{ name: string, description: string, required?: boolean }> }} def - prompt definition
 * @param {string[]} [examples] - example invocations
 * @returns {string} - the help block the model should present verbatim
 */
export function buildHelpMessage(name, def, examples = []) {
  const argumentList = def.arguments.map((a) => (a.required ? `<${a.name}>` : `[${a.name}]`)).join(" ");
  const usage = argumentList ? `Usage: /${name} ${argumentList}` : `Usage: /${name}`;
  const lines = [usage, "", def.description, "", ...def.arguments.map((a) => `  ${a.name}  ${a.description}`)];

  if (def.arguments.some((argument) => argument.name === "persona")) {
    lines.push("", "Personas:", "", ...personaTable());
  }

  if (examples.length > 0) {
    lines.push("", "Examples:", ...examples.map((e) => `  ${e}`));
  }

  return lines.join("\n");
}
