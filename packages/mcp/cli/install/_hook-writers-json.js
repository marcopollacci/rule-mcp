/** @module cli/install/hook-writers-json - the hosts whose hook file is their own */

import { guardCommand, normalized } from "./_hook-command.js";

/**
 * Cursor reads `hooks.json` at the project (`.cursor/hooks.json`) or user
 * (`~/.cursor/hooks.json`) level. Events are camelCase and each hook is a flat
 * `{ command, matcher }`; the matcher filters by tool type (`Shell`, `Write`).
 *
 * @param {{ command: string, args?: string[] }|string} launcher
 * @returns {object}
 */
export function cursorHooks(launcher) {
  const hook = (subcommand, matcher) => ({ ...(matcher && { matcher }), command: guardCommand(launcher, subcommand) });

  return {
    version: 1,
    hooks: {
      preToolUse: [hook("bash", "Shell"), hook("structure", "Write")],
      postToolUse: [hook("write", "Write")],
      sessionStart: [hook("session-start")],
      beforeSubmitPrompt: [hook("prompt-submit")],
    },
  };
}

/**
 * Kiro stores standalone hooks in `.kiro/hooks/<id>.json` (workspace) or
 * `~/.kiro/hooks/*.json` (CLI V3, every workspace). Triggers are PascalCase and
 * a command action runs in the project root.
 *
 * @param {{ command: string, args?: string[] }|string} launcher
 * @returns {object}
 */
export function kiroHooks(launcher) {
  const hook = (name, trigger, subcommand, matcher) => ({
    name,
    trigger,
    ...(matcher && { matcher }),
    action: { type: "command", command: guardCommand(launcher, subcommand) },
    timeout: 60,
    enabled: true,
  });

  return {
    version: "v1",
    hooks: [
      hook("rule-mcp-bash-guard", "PreToolUse", "bash", "shell"),
      hook("rule-mcp-structure-guard", "PreToolUse", "structure", "write"),
      hook("rule-mcp-write-report", "PostToolUse", "write", "write"),
      hook("rule-mcp-session-start", "SessionStart", "session-start"),
      hook("rule-mcp-prompt-submit", "UserPromptSubmit", "prompt-submit"),
    ],
  };
}

/**
 * The Copilot CLI `hooks.json` document. Copilot nests handlers under `hooks`
 * and offers `exec` plus `args`, so the command is an executable and an array
 * and no shell string is built. The `marker` field is what lets a reinstall
 * replace our handlers instead of duplicating them.
 *
 * @param {{ command: string, args?: string[] }|string} launcher
 * @returns {object}
 */
export function copilotHooks(launcher) {
  const hook = (subcommand) => ({
    type: "command",
    exec: normalized(launcher).command,
    args: [...(normalized(launcher).args ?? []), "guard", subcommand],
    marker: "rule-mcp",
  });

  return {
    version: 1,
    hooks: {
      sessionStart: [hook("session-start")],
      agentStop: [hook("stop")],
      preToolUse: [hook("structure"), hook("bash")],
    },
  };
}
