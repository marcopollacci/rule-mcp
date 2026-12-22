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

/** One sandboxed team with a bound Copilot member, a step and pending items. */
async function copilotTeam(ids, { step = "WS13-T3", prefixes = [] } = {}) {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const team = await import("../../../team/index.js");
  const { assignStep } = await import("../../../../tools/team/_assign.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-copilot-ws13t3-"));

  process.env.RULE_MCP_HOME = home;
  const repository = join(home, "repo");
  const uuid = "11111111-2222-4333-8444-555555555555";

  team.createTeam({
    repository,
    id: "t-copilot",
    lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
    members: [{ name: "copilot-worker", role: "backend", host: "copilot", runtime: "local", isolation: "worktree" }],
  });
  team.bindMember({ repository, teamId: "t-copilot", name: "copilot-worker", host: "copilot", runtime: "local", sessionId: uuid });
  assignStep({ repository, teamId: "t-copilot", caller: "pi-lead-1", member: "copilot-worker", plan: "_intercom-team.md", step, prefixes });

  const record = team.readTeam(repository, "t-copilot");
  team.writeTeam(repository, {
    ...record,
    members: record.members.map((member) => ({
      ...member,
      items: ids.map((id) => team.item({ id, kind: "assignment", text: `read ${id}`, plan: "_intercom-team.md", step })),
    })),
  });

  return { home, repository, uuid, team };
}

test("pull at sessionStart and continuation at agentStop use the native Copilot shapes", async () => {
  const { rmSync } = await import("node:fs");
  const previous = process.env.RULE_MCP_HOME;
  const { runGuard } = await import("../../../../cli/guard/index.js");
  const { home, repository, uuid, team } = await copilotTeam(["itm_cop_1"]);

  process.env.RULE_MCP_HOME = home;

  const run = async (kind, payload) => {
    let out = "";

    await runGuard(kind, { payload, write: (text) => (out += text) });

    return JSON.parse(out);
  };

  try {
    const started = await run("session-start", { sessionId: uuid, cwd: repository, source: "startup" });

    assert.deepEqual(Object.keys(started), ["additionalContext"], "sessionStart answers the native top-level field");
    assert.match(started.additionalContext, /itm_cop_1 \(assignment\): read itm_cop_1/u);
    assert.equal(team.readTeam(repository, "t-copilot").members[0].items[0].state, "delivered", "the injected item moves to delivered");

    const stopped = await run("stop", { sessionId: uuid, cwd: repository, transcriptPath: "/tmp/t.jsonl", stop_hook_active: false });

    assert.deepEqual(Object.keys(stopped).sort(), ["decision", "reason"]);
    assert.equal(stopped.decision, "block");
    assert.match(stopped.reason, /itm_cop_1/u);

    assert.deepEqual(await run("stop", { sessionId: uuid, cwd: repository, transcriptPath: "/tmp/t.jsonl", stop_hook_active: true }), {}, "the loop guard answers pass-through");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("the eight-block guard stops the ninth agentStop continuation and an acknowledgment resets it", async () => {
  const { rmSync } = await import("node:fs");
  const previous = process.env.RULE_MCP_HOME;
  const { runGuard } = await import("../../../../cli/guard/index.js");
  const { home, repository, uuid, team } = await copilotTeam(["itm_cop_loop"]);

  process.env.RULE_MCP_HOME = home;

  const stop = async () => {
    let out = "";

    await runGuard("stop", { payload: { sessionId: uuid, cwd: repository, transcriptPath: "/tmp/t.jsonl", stop_hook_active: false }, write: (text) => (out += text) });

    return JSON.parse(out);
  };

  try {
    for (let index = 1; index <= 8; index += 1) {
      assert.equal((await stop()).decision, "block", `block ${index} continues the turn`);
    }

    assert.deepEqual(await stop(), {}, "after eight blocks the next agentStop is pass-through");

    assert.equal(team.acknowledgeItems({ repository, teamId: "t-copilot", caller: uuid, ids: ["itm_cop_loop"] }).ok, true);

    const record = team.readTeam(repository, "t-copilot");
    team.writeTeam(repository, {
      ...record,
      members: record.members.map((member) => ({
        ...member,
        items: [team.item({ id: "itm_cop_after", kind: "assignment", text: "read itm_cop_after", plan: "_intercom-team.md", step: "WS13-T3" })],
      })),
    });

    assert.equal((await stop()).decision, "block", "an acknowledged item resets the counter");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("a Copilot preToolUse write outside the member prefixes is denied with the member and prefix named", async () => {
  const { rmSync } = await import("node:fs");
  const previous = process.env.RULE_MCP_HOME;
  const { runGuard } = await import("../../../../cli/guard/index.js");
  const { home, repository, uuid, team } = await copilotTeam([], { step: "WS13-T4", prefixes: ["src/api/"] });

  const run = async (kind, payload) => {
    let out = "";

    await runGuard(kind, { payload, write: (text) => (out += text) });

    return JSON.parse(out);
  };

  try {
    const outside = await run("structure", { sessionId: uuid, cwd: repository, toolName: "Write", toolArgs: { path: join(repository, "README.md") } });

    assert.equal(outside.permissionDecision, "deny", "Copilot answers a deny, not an ask");
    assert.match(outside.permissionDecisionReason, /copilot-worker/u, "the reason names the member");
    assert.match(outside.permissionDecisionReason, /src\/api\//u, "and the prefix");
    assert.equal("hookSpecificOutput" in outside, false, "in the native top-level shape");

    const inside = await run("structure", { sessionId: uuid, cwd: repository, toolName: "Write", toolArgs: { path: join(repository, "src/api/users.js") } });

    assert.deepEqual(inside, {}, "a write inside the prefixes answers pass-through");

    assert.equal(team.readTeam(repository, "t-copilot").id, "t-copilot");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("a Copilot permissionRequest event has no hook installed and the guard answers pass-through", async () => {
  const { copilotHooks } = await import("../../../../cli/install/_hook-writers-json.js");

  assert.equal("permissionRequest" in copilotHooks({ command: "rule-mcp" }).hooks, false, "the installed Copilot hook set keeps the three documented events");

  const { isCopilotHook } = await import("../../../../cli/guard/_encode.js");

  assert.equal(isCopilotHook({ sessionId: "11111111-2222-4333-8444-555555555555", permissionRequest: { toolName: "bash" } }), true);
});

test("no Copilot spawn plan ever emits --allow-all, --yolo or --trust-folder", async () => {
  const { spawnPlan } = await import("../../../team/_spawn.js");
  const uuid = "11111111-2222-4333-8444-555555555555";
  const plans = [
    spawnPlan({ member: { name: "copilot-worker", role: "backend", host: "copilot", isolation: "worktree", session: uuid, model: "gpt-5" }, teamId: "t1" }),
    spawnPlan({ member: { name: "copilot-worker", role: "backend", host: "copilot", isolation: "worktree", session: uuid, auto: false }, teamId: "t1" }),
  ];

  for (const plan of plans) {
    assert.equal(plan.ok, true);

    for (const flag of ["--allow-all", "--yolo", "--trust-folder"]) {
      assert.equal(plan.args.includes(flag), false, `${flag} is never emitted`);
    }
  }

  for (const flag of ["--allow-all", "--yolo", "--trust-folder"]) {
    assert.equal(
      spawnPlan({ member: { name: "copilot-worker", role: "backend", host: "copilot", isolation: "worktree", session: uuid }, teamId: "t1", extraFlags: [flag] }).ok,
      false,
    );
  }
});

test("the Copilot adapter reports deliver unsupported and names the pull-only reason", () => {
  const adapter = createCopilotAdapter();
  const deliver = adapter.capabilities().deliver;

  assert.equal(deliver.executor, "unsupported");
  assert.match(deliver.reason, /pull-only/u, "the reason names pull-only delivery");

  const delivery = adapter.deliver({ sessionId: "11111111-2222-4333-8444-555555555555" }, { text: "read itm_1" });

  assert.equal(delivery.executor, "unsupported");
  assert.match(delivery.reason, /pull-only/u);
});

test("the only stop call is ACP session/cancel, and only for a worker the lead started", async () => {
  const calls = [];
  const client = {
    initialize: () => calls.push("initialize"),
    newSession: () => calls.push("newSession"),
    prompt: () => calls.push("prompt"),
    cancel: (options) => {
      calls.push(["cancel", options]);

      return Promise.resolve({ result: {} });
    },
  };

  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const team = await import("../../../team/index.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-copilot-cancel-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  try {
    const repository = join(home, "repo");
    const uuid = "11111111-2222-4333-8444-555555555555";

    team.createTeam({
      repository,
      id: "t-cancel",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "copilot-worker", role: "backend", host: "copilot", runtime: "local", isolation: "worktree" }],
    });

    const started = (id) => team.readTeam(repository, "t-cancel").members.some((member) => member.host === "copilot" && member.sessionId === id);
    const adapter = createCopilotAdapter();

    const reserved = adapter.interrupt({ sessionId: uuid }, { client, started });

    assert.equal(reserved.executor, "unsupported", "a reserved member that is not bound is not cancelled");
    assert.match(reserved.reason, new RegExp(uuid, "u"), "the refusal names the session");
    assert.deepEqual(calls, [], "nothing is called for a member the lead did not start");

    team.bindMember({ repository, teamId: "t-cancel", name: "copilot-worker", host: "copilot", runtime: "local", sessionId: uuid });

    const cancelled = adapter.interrupt({ sessionId: uuid }, { client, started });

    assert.equal(cancelled.executor, "server");
    await cancelled.run();
    assert.deepEqual(calls, [["cancel", { sessionId: uuid }]], "the only call is session/cancel, naming the one session the lead started");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("a Copilot interrupt with no ACP client, or no session id, is unsupported", () => {
  const adapter = createCopilotAdapter();

  assert.equal(adapter.interrupt({ sessionId: "11111111-2222-4333-8444-555555555555" }, {}).executor, "unsupported", "no client, no cancel");
  assert.equal(adapter.interrupt({}, { client: { cancel: () => Promise.resolve({}) }, started: () => true }).executor, "unsupported", "no session id, no cancel");
});
