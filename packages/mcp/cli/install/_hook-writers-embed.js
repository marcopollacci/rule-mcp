/** @module cli/install/hook-writers-embed - the hosts that load source instead of JSON */

import { normalized } from "./_hook-command.js";

/**
 * The OpenCode plugin, as source text. OpenCode loads a TS plugin from
 * `.opencode/plugins`, so the installer writes code rather than a document.
 *
 * @param {{ command: string, args?: string[] }|string} launcher
 * @returns {string}
 */
export function opencodePlugin(launcher) {
  const { command, args = [] } = normalized(launcher);

  return [
    'import { spawnSync } from "node:child_process";',
    "",
    `const GUARD = ${JSON.stringify([command, ...args, "guard"])};`,
    'const WRITE = new Set(["write", "edit", "multiedit", "apply_patch"]);',
    "",
    "const run = (kind, payload) =>",
    '  spawnSync(GUARD[0], [...GUARD.slice(1), "--send", kind], { input: JSON.stringify(payload ?? {}) });',
    "",
    "export const RuleMcpHooks = async () => ({",
    '  "tool.execute.before": async (input) => run(WRITE.has(String(input?.tool ?? "").toLowerCase()) ? "structure" : "bash", input),',
    '  "tool.execute.after": async (input) => run("write", input),',
    "});",
    "",
  ].join("\n");
}

export { piExtension } from "./_hook-writers-pi.js";
