/**
 * Text writers: TOML blocks, instruction markers, and the sidecar command
 * template builders (commandBody, geminiCommand, copilotAgent).
 * @module cli/installers/writers-text
 */

import { generatedMarker } from "../../core/agents/_generated.js";
import { COMMAND_TEMPLATE_PATH, readText } from "./_paths.js";
import { INSTRUCTION_BLOCKS, INSTRUCTION_MARKER, RULES_MARKER, closingMarker } from "./_instruction.data.js";

/** The sentinels an install owns, and an uninstall sweeps. */
const INSTRUCTION_MARKERS = [INSTRUCTION_MARKER, RULES_MARKER];

const dropOrphanServerLines = (current, blockName) => {
  const marker = `[${blockName}]`;
  const at = current.indexOf(marker);

  if (at === -1) {
    return current;
  }

  const head = current.slice(0, at);
  const tail = current.slice(at);
  const kept = [];

  for (const line of head.split("\n")) {
    if (/^\s*args\s*=.*rule-mcp/u.test(line)) {
      if (kept.length > 0 && /^\s*command\s*=/u.test(kept.at(-1))) {
        kept.pop();
      }

      continue;
    }

    if (/^\s*command\s*=.*rule-mcp/u.test(line)) {
      continue;
    }

    kept.push(line);
  }

  return kept.join("\n") + tail;
};

const upsertTomlBlock = (current, blockName, block) => {
  const escapedName = blockName.replaceAll(".", String.raw`\.`);
  const re = new RegExp(String.raw`\n?\[${escapedName}\][\s\S]*?(?=\n\[[^\]]+\]|$)`, "");
  const nb = `[${blockName}]\n${block.trim()}\n`;
  const base = dropOrphanServerLines(current, blockName);

  return re.test(base) ? base.replace(re, `\n${nb}`) : `${base.trimEnd()}\n\n${nb}`;
};

/** Remove a TOML block by name. */

const removeTomlBlock = (current, blockName) => {
  const name = blockName.replaceAll(".", String.raw`\.`);
  // A server's settings live in `[mcp_servers.<name>]` and in its sub-tables,
  // `[mcp_servers.<name>.tools.<tool>]`. Removing only the parent left five
  // approvals behind in a Codex config that then still named the server, while the
  // uninstall reported success. The optional dot segment keeps a server whose name
  // starts the same (`rule-mcp-other`) out of the match.
  const pattern = new RegExp(String.raw`\n?\[${name}(?:\.[^\]]*)?\][\s\S]*?(?=\n\[[^\]]+\]|$)`, "u");
  let text = current;

  while (pattern.test(text)) {
    const next = text.replace(pattern, "");

    if (next === text) {
      break;
    }

    text = next;
  }

  return text;
};

/** Whether this text already carries one of the blocks. */
const carriesBlock = (current) => INSTRUCTION_MARKERS.some((marker) => current.includes(marker));

/** Regex-safe form of a sentinel, which is markup and not a pattern. */
const quoted = (marker) => marker.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`);

/** A block and its sentinels, with the blank lines around it. */
const blockPattern = (marker) => new RegExp(String.raw`\n*${quoted(marker)}[\s\S]*?${quoted(closingMarker(marker))}\n*`, "g");

/** Append both marked blocks, or refresh stale ones when forced. */

const appendInstruction = (current, { refresh = false } = {}) => {
  const present = carriesBlock(current);

  // A stale block is replaced so an install ships the CURRENT rules, never
  // the text a user installed once. Without --force the existing block wins.
  if (present && !refresh) {
    return current;
  }

  return `${present ? removeInstruction(current) : current.trimEnd()}\n\n${INSTRUCTION_BLOCKS.join("\n\n")}\n`;
};

/** Remove every rule-mcp instruction block, sentinels included. */

const removeInstruction = (current) => {
  if (!carriesBlock(current)) {
    return current;
  }

  let text = current;

  for (const marker of INSTRUCTION_MARKERS) {
    text = text.replaceAll(blockPattern(marker), "");
  }

  return text.trimEnd();
};

const commandTemplate = () => `${readText(COMMAND_TEMPLATE_PATH).trimEnd()}\n\n<!-- ${generatedMarker()} -->\n`;

const commandBody = () =>
  commandTemplate()
    .replace(/^---\s*\n[\s\S]*?\n---\s*\n/, "")
    .trim();

const geminiCommand = () =>
  ['description = "Route coding work through rule-mcp"', 'prompt = """', commandBody().replaceAll("$ARGUMENTS", "{{args}}"), '"""', `# ${generatedMarker()}`, ""].join("\n");

const copilotAgent = () =>
  [
    "---",
    "name: rule-mcp",
    "description: Route work through rule-mcp MCP skills and enforce validation before completion.",
    "---",
    "",
    commandBody(),
    "",
    `<!-- ${generatedMarker()} -->`,
    "",
  ].join("\n");

export { upsertTomlBlock, removeTomlBlock, appendInstruction, carriesBlock, removeInstruction, commandTemplate, commandBody, geminiCommand, copilotAgent };
