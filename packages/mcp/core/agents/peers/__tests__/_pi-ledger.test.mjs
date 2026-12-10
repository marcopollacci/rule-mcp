/**
 * @module test/core/agents/peers/pi-ledger
 *
 * WS4 meets WS2: when the turn ledger holds a fresh record, the pi adapter
 * reports what the host event proved instead of what the transcript cannot.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-ledger-"));
const stateHome = mkdtempSync(join(tmpdir(), "rule-mcp-pi-turns-"));
const previousState = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = stateHome;

const { createPiAdapter } = await import("../_pi.js");
const { STALE_AFTER_MS, recordTurn } = await import("../../../session/_turns.js");

after(() => {
  if (previousState === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousState;
  }

  rmSync(home, { recursive: true, force: true });
  rmSync(stateHome, { recursive: true, force: true });
});

/** A session file with a header, so the adapter can find it by id and project. */
function session(projectDir, sessionId, { withCall = true } = {}) {
  const dir = join(home, ".pi", "agent", "sessions", `--${projectDir.replace(/^\//, "").replaceAll("/", "-")}--`);

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `${sessionId}.jsonl`),
    [
      JSON.stringify({ type: "session", version: 3, id: sessionId, timestamp: "2026-12-07T12:00:00.000Z", cwd: projectDir }),
      JSON.stringify({ type: "session_info", name: "peer", timestamp: "2026-12-07T12:00:00.000Z" }),
      ...(withCall ? [JSON.stringify({ type: "message", message: { role: "assistant", content: [{ type: "toolCall", id: "call_1", name: "bash", arguments: {} }] } })] : []),
    ].join("\n") + "\n",
    "utf8",
  );
}

test("a fresh ledger record wins over the transcript", () => {
  session("/projects/ledger", "sess-ledger");
  recordTurn("stop", { session_id: "sess-ledger", cwd: "/projects/ledger", last_assistant_message: "green." });

  const state = createPiAdapter({ home }).observe({ sessionId: "sess-ledger", projectDir: "/projects/ledger" });

  assert.equal(state.state, "idle", "the host event proves idle where the transcript could not");
  assert.equal(state.proof, "hook");
});

test("a stale working record reads unknown, and never idle", () => {
  session("/projects/stale", "sess-stale", { withCall: false });
  recordTurn("prompt-submit", { session_id: "sess-stale", cwd: "/projects/stale", prompt_id: "prompt-9" }, { now: Date.now() - STALE_AFTER_MS - 1000 });

  const state = createPiAdapter({ home }).observe({ sessionId: "sess-stale", projectDir: "/projects/stale" });

  assert.equal(state.state, "unknown", "a turn nobody ended is not an idle session");
  assert.equal(state.proof, "none");
});

test("a ledger record names the batch the state belongs to", () => {
  session("/projects/batch", "sess-batch");
  recordTurn("prompt-submit", { session_id: "sess-batch", cwd: "/projects/batch", prompt_id: "prompt-3" }, { now: Date.now() });

  const state = createPiAdapter({ home }).observe({ sessionId: "sess-batch", projectDir: "/projects/batch" });

  assert.equal(state.state, "working");
  assert.equal(state.batchId, "prompt-3", "a verdict can name the prompt it answered");
});
