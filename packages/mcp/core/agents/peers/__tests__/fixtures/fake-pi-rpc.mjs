/**
 * A fake `pi --mode rpc` child, for the WS12-T4 tests.
 *
 * It speaks the documented framing: one JSON object per line on stdin, one
 * response per command id on stdout, and the session events a real child emits
 * (`agent_settled`). It is a fake, not a stub: an unknown command is refused the
 * way pi refuses one, so a test cannot pass by ignoring a mistake.
 */

import { createInterface } from "node:readline";

const SESSION = { sessionId: "sess-rpc", sessionName: "intercom qa", isStreaming: false, messageCount: 3, pendingMessageCount: 0 };

const state = { ...SESSION };

/** One response line. */
const reply = (record) => process.stdout.write(`${JSON.stringify(record)}\n`);

/** One session event. */
const event = (type, extra = {}) => process.stdout.write(`${JSON.stringify({ type, ...extra })}\n`);

createInterface({ input: process.stdin }).on("line", (line) => {
  let command;

  try {
    command = JSON.parse(line);
  } catch {
    reply({ type: "response", command: "parse", success: false, error: "Failed to parse command" });

    return;
  }

  const { id, type } = command;

  if (type === "get_state") {
    reply({ id, type: "response", command: "get_state", success: true, data: { ...state } });

    return;
  }

  if (type === "prompt") {
    state.isStreaming = true;
    state.messageCount += 1;
    reply({ id, type: "response", command: "prompt", success: true, data: { disposition: "started" } });
    state.isStreaming = false;
    event("agent_settled", { aborted: false });

    return;
  }

  if (type === "steer") {
    reply({ id, type: "response", command: "steer", success: true, data: { disposition: "queued" } });

    return;
  }

  if (type === "abort") {
    state.isStreaming = false;
    reply({ id, type: "response", command: "abort", success: true });
    event("agent_settled", { aborted: true });

    return;
  }

  reply({ id, type: "response", command: type, success: false, error: `Unknown command: ${type}` });
});
