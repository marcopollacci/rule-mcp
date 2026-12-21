/**
 * @module test/core/agents/peers/codex
 *
 * WS9-T3: a Codex peer is found by its UUID inside its project, never by a
 * title, and the tool-call ids come from the rollout shapes a real transcript
 * carries. The queue is injected, so no test spawns `codex`.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { createCodexAdapter } from "../_codex.js";
import { recordTurn } from "../../../session/_turns.js";
import { conformance } from "./_conformance.fixture.mjs";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-codex-"));
const stateHome = mkdtempSync(join(tmpdir(), "rule-mcp-codex-state-"));
const previousState = process.env.RULE_MCP_HOME;
const UUID = "01a2505c-383a-73a0-83ec-57eceb449294";

process.env.RULE_MCP_HOME = stateHome;

after(() => {
  if (previousState === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousState;
  }

  rmSync(home, { recursive: true, force: true });
  rmSync(stateHome, { recursive: true, force: true });
});

/** One rollout, in the shapes a real transcript carries. */
function rollout(projectDir, { id = UUID, originator = "codex_exec", calls = [], results = [] } = {}) {
  const dir = join(home, ".codex", "sessions", "2026", "12", "07");
  const meta = { type: "session_meta", payload: { id, cwd: projectDir, originator, cli_version: "0.174.0" } };
  const prompt = { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "run the gate" }] } };
  const opened = calls.map((callId) => ({ type: "response_item", payload: { type: "custom_tool_call", call_id: callId, name: "exec" } }));
  const closed = results.map((callId) => ({ type: "response_item", payload: { type: "custom_tool_call_output", call_id: callId } }));
  const lines = [meta, prompt, ...opened, ...closed].map((row) => JSON.stringify(row));

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `rollout-2026-12-07T12-55-50-${id}.jsonl`), lines.join("\n") + "\n", "utf8");
}

test("a peer is found by its UUID inside its own project", () => {
  rollout("/projects/a", { calls: ["call_1"] });

  const found = createCodexAdapter({ home }).discover({ name: UUID, projectDir: "/projects/a" });
  const elsewhere = createCodexAdapter({ home }).discover({ name: UUID, projectDir: "/projects/b" });

  assert.equal(found.status, "found");
  assert.equal(found.session.sessionId, UUID);
  assert.equal(found.session.worker, true, "codex_exec marks a non-interactive worker");
  assert.equal(elsewhere.status, "none", "a rollout in another project is not this project's peer");
});

test("a title is not an address, and the refusal says why", () => {
  const result = createCodexAdapter({ home }).discover({ name: "Refactor auth module", projectDir: "/projects/a" });

  assert.equal(result.status, "none");
  assert.match(result.reason, /UUID/u);
});

test("an open call id is the one fact the rollout proves", () => {
  rollout("/projects/b", { calls: ["call_a", "call_b"], results: ["call_a"] });

  const state = createCodexAdapter({ home }).observe({ projectDir: "/projects/b", sessionId: UUID });

  assert.equal(state.state, "working", "one result closes one call, and the other stays open");
  assert.equal(state.proof, "transcript");
  assert.deepEqual(state.lastTurn, { prompt: "run the gate", answer: null });
});

test("a queued nudge is a server delivery, and a refusal is unsupported", () => {
  rollout("/projects/c");

  const delivered = createCodexAdapter({ home, queue: () => ({ queued: true, activated: "not-asked", warning: null, reason: null }) }).deliver(
    { sessionId: UUID },
    { text: "read item itm_0001" },
  );
  const refused = createCodexAdapter({ home, queue: () => ({ queued: false, activated: "not-asked", warning: null, reason: "unknown thread" }) }).deliver(
    { sessionId: UUID },
    { text: "x" },
  );

  assert.equal(delivered.executor, "server", "the server performs this one, it is not a model instruction");
  assert.equal(delivered.run().queued, true);
  assert.equal(refused.executor, "unsupported");
});

test("the capability rows keep delivery, activation and a wake apart", () => {
  const rows = createCodexAdapter({ home }).capabilities();

  assert.equal(rows.deliver.executor, "server");
  assert.equal(rows.activate.executor, "server", "activation exists as its own call");
  assert.equal(rows.wake.executor, "unsupported", "nothing notices idleness on Codex");
  assert.equal(rows.interrupt.executor, "unsupported");
});

test("a ledger record that ended the session proves the peer idle", () => {
  const id = "01a2505c-383a-73a0-83ec-57eceb449295";
  rollout("/projects/ended", { id });
  recordTurn("session-end", { session_id: id, cwd: "/projects/ended" });

  const state = createCodexAdapter({ home }).observe({ projectDir: "/projects/ended", sessionId: id });

  assert.equal(state.state, "idle", "a session-end record says the turn is over");
  assert.equal(state.proof, "hook", "the record is the proof, not the transcript");
});

/** The suite's mount: rollouts in a temporary home, addressed by session id. */
function mount(sessions) {
  const mounted = mkdtempSync(join(tmpdir(), "rule-mcp-codex-suite-"));

  for (const session of sessions) {
    const dir = join(mounted, ".codex", "sessions", "2026", "12", "07");
    const meta = { type: "session_meta", payload: { id: session.sessionId, cwd: session.projectDir, originator: "codex_exec", cli_version: "0.174.0" } };
    const prompt = { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: session.turns.at(-1)?.prompt ?? "work" }] } };
    const opened = session.calls.map((callId) => ({ type: "response_item", payload: { type: "custom_tool_call", call_id: callId, name: "exec" } }));
    const closed = session.results.map((callId) => ({ type: "response_item", payload: { type: "custom_tool_call_output", call_id: callId } }));

    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, `rollout-2026-12-07T12-00-00-${session.sessionId}.jsonl`),
      [meta, prompt, ...opened, ...closed].map((row) => JSON.stringify(row)).join("\n") + "\n",
      "utf8",
    );
  }

  return createCodexAdapter({ home: mounted, queue: () => ({ queued: true, activated: "not-asked", warning: null, reason: null }) });
}

for (const testCase of conformance({ mount, addressing: "session-id" })) {
  test(testCase.name, testCase.run);
}

test("a discovered Codex session carries the project its rollout names, the fact a join check reads", () => {
  rollout("/projects/cwd-owner", { id: "01a299d6-52bc-7143-abc7-767bc7ac4999" });

  const found = createCodexAdapter({ home }).discover({ name: "01a299d6-52bc-7143-abc7-767bc7ac4999", projectDir: "/projects/cwd-owner" });

  assert.equal(found.status, "found");
  assert.equal(found.session.projectDir, "/projects/cwd-owner", "the rollout cwd is the session's own project");
});
