/**
 * @module core/agents/peers/pi-rpc
 *
 * The pi runtime a spawned worker exposes: `pi --mode rpc` reads JSONL commands
 * on stdin and writes responses and session events on stdout (WS12-T4).
 *
 * This is the seam `interrupt` and `activate` will use for a worker the
 * orchestrator owns. It stays separate from the socket path (WS12-T9): a live
 * session a person opened has no RPC handle, and this module cannot invent one.
 *
 * Every call carries an id and is correlated by it, so two outstanding commands
 * never answer each other. A call that never answers resolves as a failure
 * rather than hanging the caller.
 */

import { spawn as spawnChild } from "node:child_process";

/** How long one command may wait for its response, in milliseconds. */
export const RPC_TIMEOUT_MS = 10_000;

/**
 * One command line, as pi documents it.
 *
 * @param {string} id
 * @param {string} type
 * @param {object} [params]
 * @returns {string}
 */
export function rpcLine(id, type, params = {}) {
  return `${JSON.stringify({ id, type, ...params })}\n`;
}

/**
 * What a prompt response says happened, in pi's own words.
 *
 * @param {object|null} response
 * @returns {"started"|"queued"|"handled"|"failed"}
 */
export function dispositionOf(response) {
  const disposition = response?.data?.disposition;

  if (response?.success !== true) {
    return "failed";
  }

  return ["started", "queued", "handled"].includes(disposition) ? disposition : "handled";
}

/**
 * A client over one RPC child.
 *
 * @param {{ spawn?: () => import("node:child_process").ChildProcess, timeoutMs?: number }} [options]
 * @returns {{ prompt: (message: string) => Promise<object>, steer: (message: string) => Promise<object>, abort: () => Promise<object>, getState: () => Promise<object>, events: (listener: (event: object) => void) => void, close: () => void }}
 */
export function createPiRpc({ spawn = () => spawnChild("pi", ["--mode", "rpc"], { stdio: ["pipe", "pipe", "inherit"] }), timeoutMs = RPC_TIMEOUT_MS } = {}) {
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

  /** Send one command and wait for the response with the same id. */
  const call = (type, params) =>
    new Promise((resolve) => {
      sequence += 1;

      const id = `rule-mcp-${sequence}`;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ id, type: "response", command: type, success: false, error: "the child did not answer" });
      }, timeoutMs);

      pending.set(id, { resolve, timer });
      child.stdin?.write(rpcLine(id, type, params));
    });

  return {
    prompt: (message) => call("prompt", { message }),
    steer: (message) => call("steer", { message }),
    abort: () => call("abort"),
    getState: () => call("get_state"),
    events(listener) {
      listeners.push(listener);
    },
    close() {
      child.kill();
    },
  };
}
