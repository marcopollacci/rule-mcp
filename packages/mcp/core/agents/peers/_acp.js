/**
 * @module core/agents/peers/acp
 *
 * The Agent Client Protocol client: JSON-RPC 2.0 over stdio, which is what
 * `copilot --acp` speaks (WS13-T4 of the intercom adapters plan).
 *
 * Five methods are called, and one of them exists to prove a refusal. `initialize`
 * says what the agent declares, and the session-setup page documents that a client
 * checks `loadSession` before calling `session/load`. The client therefore asks
 * first, and an undeclared capability comes back as an error it can read.
 *
 * Copilot's own ACP implementation was not exercised here: its `--acp` flag is
 * documented by `copilot --help` on 1.0.103, and the protocol is the published
 * one. That distance is stated rather than papered over, because a documented
 * capability is not an exercised adapter.
 */

import { spawn as spawnChild } from "node:child_process";

/** How long one request may wait for its answer, in milliseconds. */
export const ACP_TIMEOUT_MS = 15_000;

/**
 * One JSON-RPC request line.
 *
 * @param {number|string} id
 * @param {string} method
 * @param {object} [params]
 * @returns {string}
 */
export function acpLine(id, method, params = {}) {
  return `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`;
}

/**
 * A client over one ACP child.
 *
 * @param {{ spawn?: () => import("node:child_process").ChildProcess, timeoutMs?: number }} [options]
 * @returns {{ initialize: () => Promise<object>, newSession: (options?: object) => Promise<object>, loadSession: (options: object) => Promise<object>, prompt: (options: object) => Promise<object>, cancel: (options: object) => Promise<object>, updates: (listener: (update: object) => void) => void, close: () => void }}
 */
export function createAcpClient({ spawn = () => spawnChild("copilot", ["--acp"], { stdio: ["pipe", "pipe", "inherit"] }), timeoutMs = ACP_TIMEOUT_MS } = {}) {
  const child = spawn();
  const pending = new Map();
  const listeners = [];
  let buffer = "";
  let sequence = 0;

  child.stdout?.setEncoding("utf8");
  child.stdout?.on("data", (chunk) => {
    buffer += chunk;

    let at = buffer.indexOf("\n");

    while (at >= 0) {
      const line = buffer.slice(0, at).trim();

      buffer = buffer.slice(at + 1);
      at = buffer.indexOf("\n");

      if (line === "") {
        continue;
      }

      let record;

      try {
        record = JSON.parse(line);
      } catch {
        continue;
      }

      const waiting = record?.id === undefined ? undefined : pending.get(record.id);

      if (waiting) {
        clearTimeout(waiting.timer);
        pending.delete(record.id);
        waiting.resolve(record);

        continue;
      }

      for (const listener of listeners) {
        listener(record);
      }
    }
  });

  /** Send one request and wait for the response with the same id. */
  const call = (method, params) =>
    new Promise((resolve) => {
      sequence += 1;

      const id = `rule-mcp-${sequence}`;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ jsonrpc: "2.0", id, error: { code: -32_000, message: "the agent did not answer" } });
      }, timeoutMs);

      pending.set(id, { resolve, timer });
      child.stdin?.write(acpLine(id, method, params));
    });

  return {
    initialize: () => call("initialize", { clientCapabilities: {} }),
    newSession: ({ cwd, mcpServers = [] } = {}) => call("session/new", { cwd, mcpServers }),
    loadSession: ({ sessionId, cwd, mcpServers = [] }) => call("session/load", { sessionId, cwd, mcpServers }),
    prompt: ({ sessionId, text }) => call("session/prompt", { sessionId, prompt: [{ type: "text", text }] }),
    cancel: ({ sessionId }) => call("session/cancel", { sessionId }),
    updates(listener) {
      listeners.push(listener);
    },
    close() {
      child.kill();
    },
  };
}
