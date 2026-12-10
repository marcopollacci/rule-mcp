/**
 * @module test/core/agents/peers/copilot
 *
 * WS13-T6 and T7: the Copilot adapter answers only what the host proves. The
 * ledger gives the state, discovery says why it cannot resolve a peer, and the
 * three capabilities the host does not offer are named instead of imitated.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const stateHome = mkdtempSync(join(tmpdir(), "rule-mcp-copilot-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = stateHome;

const { createCopilotAdapter } = await import("../_copilot.js");
const { recordTurn } = await import("../../../session/_turns.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(stateHome, { recursive: true, force: true });
});

const project = "/projects/copilot";
const sessionId = "01a2505c-383a-73a0-83ec-57eceb4492cc";

test("the ledger the hooks write is the only proof of state", () => {
  const adapter = createCopilotAdapter();

  recordTurn("prompt-submit", { session_id: sessionId, cwd: project, prompt_id: "prompt-1" }, { now: Date.now() });

  const working = adapter.observe({ projectDir: project, sessionId });

  assert.equal(working.state, "working");
  assert.equal(working.proof, "hook", "the host event is the proof, not an inference");

  recordTurn("stop", { session_id: sessionId, cwd: project }, { now: Date.now() });

  assert.equal(adapter.observe({ projectDir: project, sessionId }).state, "idle");
  assert.equal(adapter.observe({ projectDir: project, sessionId: "unknown-session" }).state, "unknown", "a session with no record proves nothing");
});

test("discovery says why a Copilot peer cannot be resolved", () => {
  const result = createCopilotAdapter().discover({ name: "video engine", projectDir: project });

  assert.equal(result.status, "none");
  assert.match(result.reason, /roster claim/u, "the reason names the claim that would make it resolvable");
});

test("delivery is pull, and the three missing capabilities are named", () => {
  const adapter = createCopilotAdapter();
  const rows = adapter.capabilities();

  assert.equal(adapter.deliver({}, {}).executor, "unsupported");
  assert.match(adapter.deliver({}, {}).reason, /pull-only/u, "the reason says how the item actually reaches the peer");
  assert.equal(rows.deliver.executor, "unsupported");
  assert.equal(rows.wake.executor, "unsupported");
  assert.equal(rows.activate.executor, "unsupported");
  assert.equal(rows.interrupt.executor, "unsupported");
  assert.equal(rows.observe.executor, "server", "observe is performed here");
  assert.equal(rows.pull.executor, "hook", "and the pull happens in the host's own hooks");
});
