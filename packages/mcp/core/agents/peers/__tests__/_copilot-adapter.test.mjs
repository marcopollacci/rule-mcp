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

test("a Copilot member is reserved with its roster UUID before spawn and binds before its first write", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { spawnPlan } = await import("../../../team/_spawn.js");
  const team = await import("../../../team/index.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-copilot-reserve-"));
  const previous = process.env.RULE_MCP_HOME;
  const uuid = "11111111-2222-4333-8444-555555555555";

  process.env.RULE_MCP_HOME = home;

  try {
    const repository = join(home, "repo");
    const lead = { host: "pi", runtime: "local", sessionId: "pi-lead-1" };
    const member = { name: "copilot-worker", role: "backend", host: "copilot", runtime: "local", isolation: "worktree", session: uuid };

    team.createTeam({ repository, id: "t-copilot", lead, members: [member] });

    const reserved = team.readTeam(repository, "t-copilot").members[0];

    assert.equal(reserved.state, "reserved");
    assert.equal(reserved.sessionId, null, "nothing native exists before the process starts");

    const plan = spawnPlan({ member: { ...reserved, ...member }, teamId: "t-copilot" });

    assert.equal(plan.ok, true);
    assert.equal(plan.command, "copilot");
    assert.equal(plan.args.includes("--session-id"), true, "the roster UUID is the reserved native id");
    assert.equal(plan.args[plan.args.indexOf("--session-id") + 1], uuid);

    assert.equal(team.teamOfSession(repository, uuid), null, "before binding the member is not found by the reserved id");

    team.bindMember({ repository, teamId: "t-copilot", name: "copilot-worker", host: "copilot", runtime: "local", sessionId: uuid });

    assert.equal(team.teamOfSession(repository, uuid)?.member?.name, "copilot-worker", "after binding the first write gate reads the member");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("the guard answers the three Copilot events in their native output shape", async () => {
  const { encodeHookAnswer, encodeLifecycleAnswer } = await import("../../../../cli/guard/_encode.js");
  const startPayload = { sessionId: "11111111-2222-4333-8444-555555555555", cwd: "/repo", source: "startup" };
  const stopPayload = { sessionId: "11111111-2222-4333-8444-555555555555", transcriptPath: "/tmp/t.jsonl", stop_hook_active: false };
  const toolPayload = { sessionId: "11111111-2222-4333-8444-555555555555", toolName: "bash", toolArgs: { command: "git commit -m x" } };

  const started = encodeLifecycleAnswer("session-start", { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "read the ledger" } }, startPayload);

  assert.deepEqual(started, { additionalContext: "read the ledger" }, "sessionStart answers additionalContext, not hookSpecificOutput");
  assert.equal("hookSpecificOutput" in started, false);

  const stopped = encodeLifecycleAnswer("stop", { decision: "block", reason: "itm_1 is owed" }, stopPayload);

  assert.deepEqual(stopped, { decision: "block", reason: "itm_1 is owed" }, "agentStop keeps the documented block and reason");
  assert.deepEqual(encodeLifecycleAnswer("stop", {}, stopPayload), {}, "an empty stop is pass-through");

  const denied = encodeHookAnswer(
    { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "outside the perimeter" } },
    toolPayload,
  );

  assert.deepEqual(denied, { permissionDecision: "deny", permissionDecisionReason: "outside the perimeter" }, "preToolUse answers the documented decision fields");
  assert.equal("hookSpecificOutput" in denied, false);
  assert.deepEqual(encodeHookAnswer({}, toolPayload), {}, "an empty answer is pass-through, which allows");
});

test("the Claude lifecycle and permission shapes stay untouched beside the Copilot ones", async () => {
  const { encodeHookAnswer, encodeLifecycleAnswer } = await import("../../../../cli/guard/_encode.js");
  const claudeStart = { session_id: "sess-claude", cwd: "/repo", source: "startup" };
  const claudeTool = { session_id: "sess-claude", tool_input: { command: "x" } };
  const context = { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "read the ledger" } };
  const ask = { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "confirm" } };

  assert.equal(encodeLifecycleAnswer("session-start", context, claudeStart), context, "Claude keeps hookSpecificOutput");
  assert.equal(encodeHookAnswer(ask, claudeTool), ask, "Claude keeps permissionDecision inside hookSpecificOutput");
});
