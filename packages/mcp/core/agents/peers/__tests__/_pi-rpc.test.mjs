/**
 * @module test/core/agents/peers/pi-rpc
 *
 * WS12-T4: the RPC client against a fake child. The four commands pi documents
 * for a worker the orchestrator owns, each correlated by its own id.
 */

import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";

import { createPiRpc, dispositionOf, rpcLine } from "../_pi-rpc.js";

const child = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-pi-rpc.mjs");
const opened = [];

/** A client over the fake child, with its own copy of the fixture. */
function client() {
  const handle = createPiRpc({ spawn: () => spawn(process.execPath, [child], { stdio: ["pipe", "pipe", "inherit"] }) });

  opened.push(handle);

  return handle;
}

after(() => {
  for (const handle of opened) {
    handle.close();
  }
});

test("a command line is one JSON object with its id", () => {
  const line = rpcLine("rule-mcp-1", "prompt", { message: "read the ledger" });

  assert.ok(line.endsWith("\n"), "one record per line is the framing");
  assert.deepEqual(JSON.parse(line), { id: "rule-mcp-1", type: "prompt", message: "read the ledger" });
});

test("prompt answers with its disposition, not with completion", async () => {
  const rpc = client();
  const response = await rpc.prompt("read the ledger item");

  assert.equal(response.success, true);
  assert.equal(dispositionOf(response), "started", "accepted is not finished, and the answer says which");
});

test("get_state reports a streaming flag a caller can trust", async () => {
  const rpc = client();
  const response = await rpc.getState();

  assert.equal(response.data.sessionId, "sess-rpc");
  assert.equal(response.data.isStreaming, false);
  assert.equal(response.data.sessionName, "intercom qa");
});

test("steer queues without interrupting, and abort closes the turn", async () => {
  const rpc = client();
  const steer = await rpc.steer("also run the gate");
  const abort = await rpc.abort();

  assert.equal(dispositionOf(steer), "queued");
  assert.equal(abort.success, true);
});

test("two outstanding commands never answer each other", async () => {
  const rpc = client();
  const settled = [];

  rpc.events((event) => settled.push(event.type));

  const [state, prompted] = await Promise.all([rpc.getState(), rpc.prompt("go")]);

  assert.equal(state.command, "get_state");
  assert.equal(prompted.command, "prompt");

  await new Promise((resolve) => setTimeout(resolve, 50));

  assert.ok(settled.includes("agent_settled"), "session events are not swallowed by the client");
});

test("a refusal is a failure, and a silent child times out instead of hanging", async () => {
  assert.equal(dispositionOf({ success: false, error: "Unknown command" }), "failed");
  assert.equal(dispositionOf(null), "failed");

  const silent = createPiRpc({ spawn: () => spawn(process.execPath, ["-e", "process.stdin.resume()"], { stdio: ["pipe", "pipe", "inherit"] }), timeoutMs: 30 });
  const response = await silent.prompt("go");

  silent.close();

  assert.equal(response.success, false, "an answer that never comes is a failure the caller can act on");
  assert.match(response.error, /did not answer/u);
});
