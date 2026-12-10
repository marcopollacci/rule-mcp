/**
 * A fake `copilot --acp` child, for the WS13-T4 tests.
 *
 * It speaks JSON-RPC 2.0 over stdio: `initialize` declares a capability set that
 * deliberately omits `loadSession`, so a client that calls `session/load` anyway
 * meets the documented refusal instead of a silent success.
 */

import { createInterface } from "node:readline";

const reply = (record) => process.stdout.write(`${JSON.stringify(record)}\n`);
const result = (id, data) => reply({ jsonrpc: "2.0", id, result: data });
const error = (id, code, message) => reply({ jsonrpc: "2.0", id, error: { code, message } });

const capabilities = { protocolVersion: 1, agentCapabilities: { loadSession: false, promptCapabilities: { image: false } } };

createInterface({ input: process.stdin }).on("line", (line) => {
  let request;

  try {
    request = JSON.parse(line);
  } catch {
    reply({ jsonrpc: "2.0", id: null, error: { code: -32_700, message: "Parse error" } });

    return;
  }

  const { id, method } = request;

  if (method === "initialize") {
    result(id, capabilities);

    return;
  }

  if (method === "session/new") {
    result(id, { sessionId: "01a2505c-383a-73a0-83ec-57eceb4492aa" });

    return;
  }

  if (method === "session/load") {
    error(id, -32_602, "Method not found: loadSession is not declared");

    return;
  }

  if (method === "session/prompt") {
    process.stdout.write(
      `${JSON.stringify({ jsonrpc: "2.0", method: "session/update", params: { sessionId: request.params.sessionId, update: { sessionUpdate: "agent_message_chunk" } } })}\n`,
    );
    result(id, { stopReason: "end_turn" });

    return;
  }

  if (method === "session/cancel") {
    result(id, {});

    return;
  }

  error(id, -32_601, `Method not found: ${method}`);
});
