/**
 * @module core/agents/peers
 *
 * The adapter contract and its registry: one host, one module, four answers
 * (discover, observe, deliver, capabilities), and an explicit unsupported reply
 * for a host this build cannot reach.
 */

import { createClaudeAdapter } from "./_claude.js";
import { createCodexAdapter } from "./_codex.js";
import { createCopilotAdapter } from "./_copilot.js";
import { createOpencodeAdapter } from "./_opencode.js";
import { createPiAdapter } from "./_pi.js";
import { createAdapterRegistry } from "./_registry.js";

export * from "./_contract.js";
export * from "./_registry.js";
export * from "./_pi.js";
export * from "./_pi-session.js";
export * from "./_pi-state.js";
export * from "./_claude.js";
export * from "./_claude-session.js";
export * from "./_client-host.js";
export * from "./_pi-presence.js";
export * from "./_pi-spawn.js";
export * from "./_pi-rpc.js";
export * from "./_codex-queue.js";
export * from "./_codex-run.js";
export * from "./_codex-session.js";
export * from "./_codex.js";
export * from "./_acp.js";
export * from "./_copilot.js";
export * from "./_opencode.js";
export * from "./_opencode-api.js";

/**
 * The OpenCode server a caller points this build at, or "" when none is named.
 *
 * OpenCode's background service picks its port at start and documents no default
 * endpoint, so the URL is an explicit fact the caller supplies. `opencode api`
 * is not an alternative transport: it exits 0 on HTTP 400 and prints a text
 * line, so an adapter over it would read a refusal as success and lose the 409
 * that proves an id was not reused.
 *
 * @param {Record<string, string|undefined>} [env]
 * @returns {string}
 */
export function opencodeUrlOf(env = process.env) {
  return String(env.RULE_MCP_OPENCODE_URL ?? "").trim();
}

/**
 * The adapters this build ships, wired into one registry.
 *
 * OpenCode joins it only when a URL is named: without one there is nothing to
 * call, and a host with no adapter is `unsupported` with the outbox, which is
 * the truth rather than a guess at a port.
 *
 * @param {{ home?: string, opencodeUrl?: string }} [options]
 * @returns {{ get: (host: string) => object|null, hosts: () => string[] }}
 */
export function defaultAdapterRegistry({ home, opencodeUrl = opencodeUrlOf() } = {}) {
  const opencode = opencodeUrl === "" ? [] : [createOpencodeAdapter({ baseUrl: opencodeUrl })];

  return createAdapterRegistry({
    adapters: [
      createPiAdapter({ ...(home && { home }) }),
      createClaudeAdapter({ ...(home && { home }) }),
      createCodexAdapter({ ...(home && { home }) }),
      createCopilotAdapter(),
      ...opencode,
    ],
  });
}
