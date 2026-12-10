/**
 * @module test/core/agents/peers/claude
 *
 * WS5: Claude Code on the contract. The mount writes transcripts in the row
 * shapes cut from a real file written by Claude Code 2.1.275 and redacted to
 * structure only, so the conformance suite runs against the same reader the
 * sidecar will use.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";

import { slugsFor } from "../../transcripts/_fs.js";
import { CLAUDE_IDLE_SINCE, CLAUDE_MESSAGE_SINCE, createClaudeAdapter } from "../_claude.js";
import { nameOf, openCalls, readClaudeSession } from "../_claude-session.js";
import { conformance, fixture } from "./_conformance.fixture.mjs";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const homes = [];
const stateHome = mkdtempSync(join(tmpdir(), "rule-mcp-claude-turns-"));
const previousState = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = stateHome;

after(() => {
  for (const home of homes) {
    rmSync(home, { recursive: true, force: true });
  }

  if (previousState === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousState;
  }

  rmSync(stateHome, { recursive: true, force: true });
});

/** The rows one fixture session becomes, in Claude's own field names. */
function rowsOf(session) {
  const lines = [JSON.stringify({ type: "custom-title", customTitle: session.name, sessionId: session.sessionId })];

  for (const turn of session.turns) {
    lines.push(JSON.stringify({ type: "user", message: { role: "user", content: [{ type: "text", text: turn.prompt }] } }));

    if (turn.answer !== null) {
      lines.push(JSON.stringify({ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: turn.answer }] } }));
    }
  }

  for (const id of session.calls) {
    lines.push(JSON.stringify({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", id, name: "Read", input: {} }] } }));
  }

  for (const id of session.results) {
    lines.push(JSON.stringify({ type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "ok" }] } }));
  }

  return lines.join("\n") + "\n";
}

/** A fresh home holding these transcripts, and an adapter over it. */
function mount(sessions) {
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-claude-peer-"));

  homes.push(home);

  for (const session of sessions) {
    const dir = join(home, ".claude", "projects", slugsFor(session.projectDir).claude);

    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${session.sessionId}.jsonl`), rowsOf(session), "utf8");
  }

  return createClaudeAdapter({ home });
}

for (const testCase of conformance({ mount })) {
  test(testCase.name, testCase.run);
}

test("a real transcript pins the naming rows and the call ids", () => {
  const session = readClaudeSession(join(fixtures, "claude-transcript.jsonl"), "/projects/a");
  const entries = [{ type: "agent-name", agentName: "Named later" }];

  assert.equal(session.name, "Video Engine Sidecar", "the last naming row wins over the earlier custom-title");
  assert.equal(nameOf(entries), "Named later", "an agent-name row names the session on its own");
  assert.deepEqual([...session.open], ["toolu_open"], "a result for another id closes nothing");
  assert.equal(openCalls([{ message: { content: [{ type: "tool_result", tool_use_id: "x" }] } }]).size, 0);
  assert.deepEqual(session.lastTurn, { prompt: "review the batch", answer: null }, "no answer arrived after the prompt");
});

test("the ledger proves idle, and the transcript is only the fallback", async () => {
  const { recordTurn } = await import("../../../session/_turns.js");
  const adapter = mount([fixture({ projectDir: "/projects/ledger", sessionId: "sess-ledger", calls: ["toolu_1"] })]);

  const before = adapter.observe({ projectDir: "/projects/ledger", sessionId: "sess-ledger" });

  assert.equal(before.state, "working", "an open call id is the one fact the transcript proves");
  assert.equal(before.proof, "transcript");

  recordTurn("stop", { session_id: "sess-ledger", cwd: "/projects/ledger" });

  const after = adapter.observe({ projectDir: "/projects/ledger", sessionId: "sess-ledger" });

  assert.equal(after.state, "idle", "the host event outranks the transcript");
  assert.equal(after.proof, "hook");
});

test("a session with no record and no open call proves nothing", () => {
  const adapter = mount([fixture({ projectDir: "/projects/quiet", sessionId: "sess-quiet" })]);
  const state = adapter.observe({ projectDir: "/projects/quiet", sessionId: "sess-quiet" });

  assert.equal(state.state, "unknown");
  assert.equal(state.proof, "none");
});

test("deliver and wake name SendMessage, and the wake states its two versions and limits", () => {
  const adapter = mount([fixture({ name: "video engine" })]);
  const deliver = adapter.deliver({ name: "video engine" }, { text: "read ledger item itm_0001" });
  const wake = adapter.wake();

  assert.equal(deliver.executor, "model");
  assert.match(deliver.instruction, /SendMessage/u);
  assert.match(deliver.instruction, /video engine/u);
  assert.equal(wake.executor, "model");
  assert.match(wake.instruction, /notify_when_idle/u);
  assert.ok(wake.instruction.includes(CLAUDE_IDLE_SINCE), "the idle floor is stated as documented");
  assert.match(wake.instruction, /twelve hours/u);
  assert.equal(CLAUDE_MESSAGE_SINCE, "2.1.224");
});

test("a session with no naming row has no name and is never found", () => {
  const adapter = mount([fixture({ name: "", projectDir: "/projects/unnamed", sessionId: "sess-unnamed" })]);
  const result = adapter.discover({ name: "anything", projectDir: "/projects/unnamed" });

  assert.equal(result.status, "none");
});
