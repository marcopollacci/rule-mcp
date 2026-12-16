/**
 * The files each host installer regenerates, beyond its MCP config entry.
 *
 * One list declares what install writes and what uninstall may sweep. A
 * generated file carries the marker in its header; a shared hook file carries
 * the hook marker inside its entries. Both are checked before removal.
 */

import { join } from "node:path";

import { HOME } from "../_paths.js";

/** The Pi agent directory, honoring PI_CODING_AGENT_DIR. */
export function piAgentDir() {
  return process.env.PI_CODING_AGENT_DIR ? join(process.env.PI_CODING_AGENT_DIR) : join(HOME, ".pi", "agent");
}

const hookPaths = () => ({
  claude: join(HOME, ".claude", "settings.json"),
  codex: join(HOME, ".codex", "hooks.json"),
  cursor: join(HOME, ".cursor", "hooks.json"),
  gemini: join(HOME, ".gemini", "settings.json"),
  copilot: join(HOME, ".copilot", "hooks", "rule-mcp.json"),
  kiro: join(HOME, ".kiro", "hooks", "rule-mcp.json"),
});

/**
 * The hook document one native host reads, or null when it has none.
 *
 * @param {string} agent
 * @returns {string|null}
 */
export function hookFilePath(agent) {
  return hookPaths()[agent] ?? null;
}

/**
 * Every generated or shared hook file one host may own.
 *
 * @param {string} id
 * @returns {Array<{ file: string, kind: "generated" | "hook" | "command" }>}
 */
export function ownedEntries(id) {
  const entries = [];
  const add = (file, kind) => {
    if (file) {
      entries.push({ file, kind });
    }
  };

  const hook = (agent) => add(hookFilePath(agent), "hook");

  switch (id) {
    case "pi": {
      const dir = piAgentDir();
      add(join(dir, "prompts", "rule.md"), "command");
      add(join(dir, "extensions", "rule-mcp-help.js"), "generated");
      add(join(dir, "extensions", "rule-mcp-resume.js"), "generated");
      add(join(dir, "extensions", "rule-mcp-guard.js"), "generated");
      break;
    }
    case "opencode": {
      const dir = join(HOME, ".config", "opencode");

      add(join(dir, "plugins", "rule-mcp-help.js"), "generated");
      break;
    }
    case "claude": {
      add(join(HOME, ".claude", "commands", "rule.md"), "command");
      hook("claude");
      break;
    }
    case "codex": {
      hook("codex");
      break;
    }
    case "cursor": {
      add(join(process.cwd(), ".cursor", "commands", "rule.md"), "command");
      hook("cursor");
      break;
    }
    case "gemini": {
      add(join(HOME, ".gemini", "commands", "rule.toml"), "command");
      hook("gemini");
      break;
    }
    case "copilot": {
      add(join(HOME, ".copilot", "agents", "rule-mcp.agent.md"), "generated");
      hook("copilot");
      break;
    }
    case "kiro": {
      hook("kiro");
      break;
    }
    default: {
      break;
    }
  }

  return entries;
}
