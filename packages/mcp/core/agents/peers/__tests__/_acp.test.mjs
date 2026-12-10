/**
 * @module test/core/agents/peers/acp
 *
 * WS13-T4: the ACP client against a fake agent. The capability set is asked for
 * before it is used, a prompt streams updates and answers a stop reason, and an
 * undeclared capability is a refusal the caller can read.
 */

import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";

import { acpLine, createAcpClient } from "../_acp.js";

const child = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-copilot-acp.mjs");
const opened = [];

/** A client over the fake agent. */
function client() {
  const handle = createAcpClient({ spawn: () => spawn(process.execPath, [child], { stdio: ["pipe", "pipe", "inherit"] }) });

  opened.push(handle);

  return handle;
}

after(() => {
  for (const handle of opened) {
    handle.close();
  }
});

test("a request is one JSON-RPC object per line", () => {
  const line = acpLine("rule-mcp-1", "session/new", { cwd: "/projects/a" });

  assert.ok(line.endsWith("\n"), "the framing is one record per line");
  assert.deepEqual(JSON.parse(line), { jsonrpc: "2.0", id: "rule-mcp-1", method: "session/new", params: { cwd: "/projects/a" } });
});

test("initialize says which capabilities the agent declares", async () => {
  const response = await client().initialize();

  assert.equal(response.result.agentCapabilities.loadSession, false, "a client must ask before it loads");
});

test("a session is created with the working directory the caller names", async () => {
  const response = await client().newSession({ cwd: "/projects/a" });

  assert.match(response.result.sessionId, /^01a2505c/u, "the agent assigns the session id");
});

test("a prompt streams updates and answers a stop reason", async () => {
  const handle = client();
  const updates = [];

  handle.updates((update) => updates.push(update));

  const response = await handle.prompt({ sessionId: "05ac", text: "read the ledger" });

  assert.equal(response.result.stopReason, "end_turn", "accepted is not the same as finished, and the agent says which");
  assert.equal(updates[0].method, "session/update", "updates are notifications, not responses");
});

test("cancel is its own call", async () => {
  const response = await client().cancel({ sessionId: "05ac" });

  assert.deepEqual(response.result, {});
});

test("an undeclared capability is a refusal the caller reads, never a throw", async () => {
  const response = await client().loadSession({ sessionId: "05ac", cwd: "/projects/a" });

  assert.equal(response.result, undefined);
  assert.match(response.error.message, /loadSession is not declared/u);
});
