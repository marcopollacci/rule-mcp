/**
 * WS10-T3, Codex portability gate at the guard: pull, acknowledgment, crash
 * replay and loop suppression, with the Codex lifecycle output shapes.
 */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-guard-codex-pull-"));
const previous = process.env.RULE_MCP_HOME;
const previousHost = process.env.RULE_MCP_HOOK_HOST;

process.env.RULE_MCP_HOME = home;

const { runGuard } = await import("../index.js");
const { acknowledgeItems, bindMember, createTeam, item, readTeam, writeTeam } = await import("../../../core/team/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  if (previousHost === undefined) {
    delete process.env.RULE_MCP_HOOK_HOST;
  } else {
    process.env.RULE_MCP_HOOK_HOST = previousHost;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** Run one guard subcommand the way an installed Codex hook does. */
async function run(kind, payload) {
  let out = "";

  process.env.RULE_MCP_HOOK_HOST = "codex";

  try {
    await runGuard(kind, { payload, write: (text) => (out += text) });
  } finally {
    if (previousHost === undefined) {
      delete process.env.RULE_MCP_HOOK_HOST;
    } else {
      process.env.RULE_MCP_HOOK_HOST = previousHost;
    }
  }

  return JSON.parse(out);
}

/** A team with one bound Codex member holding the given item ids. */
function teamWithItems(teamId, sessionId, ids) {
  createTeam({
    repository,
    id: teamId,
    lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
    members: [{ name: "codex-worker", role: "backend", host: "codex", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId, name: "codex-worker", host: "codex", runtime: "local", sessionId });

  const record = readTeam(repository, teamId);
  const members = record.members.map((member) => ({
    ...member,
    items: ids.map((id) => item({ id, kind: "assignment", text: `read ${id}` })),
  }));

  writeTeam(repository, { ...record, members });
}

test("pull and continuation reach Codex with only the documented fields", async () => {
  teamWithItems("t1", "sess-codex-1", ["itm_1", "itm_2"]);

  const prompt = await run("prompt-submit", { session_id: "sess-codex-1", cwd: repository, turn_id: "turn-1", prompt: "continue" });

  assert.deepEqual(Object.keys(prompt.hookSpecificOutput).sort(), ["additionalContext", "hookEventName"]);
  assert.equal(prompt.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.match(prompt.hookSpecificOutput.additionalContext, /itm_1 \(assignment\)/u);
  assert.match(prompt.hookSpecificOutput.additionalContext, /itm_2 \(assignment\)/u);
  assert.deepEqual(
    readTeam(repository, "t1").members[0].items.map((entry) => entry.state),
    ["delivered", "delivered"],
  );

  const stop = await run("stop", { session_id: "sess-codex-1", cwd: repository, turn_id: "turn-1" });

  assert.deepEqual(Object.keys(stop).sort(), ["decision", "reason"]);
  assert.equal(stop.decision, "block");
  assert.match(stop.reason, /itm_1/u);
});

test("an acknowledged item is not injected again and the turn is not continued", async () => {
  const acknowledged = acknowledgeItems({ repository, teamId: "t1", caller: "sess-codex-1", ids: ["itm_1", "itm_2"] });

  assert.equal(acknowledged.ok, true);

  const prompt = await run("prompt-submit", { session_id: "sess-codex-1", cwd: repository, turn_id: "turn-2", prompt: "continue" });

  assert.doesNotMatch(prompt.hookSpecificOutput.additionalContext, /itm_1/u);
  assert.deepEqual(await run("stop", { session_id: "sess-codex-1", cwd: repository, turn_id: "turn-2" }), {});
});

test("a crash before acknowledgment replays the same item id and the ack stays idempotent", async () => {
  teamWithItems("t2", "sess-codex-2", ["itm_crash"]);

  const first = await run("prompt-submit", { session_id: "sess-codex-2", cwd: repository, turn_id: "turn-a", prompt: "start" });

  assert.match(first.hookSpecificOutput.additionalContext, /itm_crash/u);

  const second = await run("prompt-submit", { session_id: "sess-codex-2", cwd: repository, turn_id: "turn-b", prompt: "again" });

  assert.doesNotMatch(second.hookSpecificOutput.additionalContext, /itm_crash/u, "the injected item is not repeated in the context");

  const stop = await run("stop", { session_id: "sess-codex-2", cwd: repository, turn_id: "turn-b" });

  assert.equal(stop.decision, "block", "the agenda still names the same id after a crash");
  assert.match(stop.reason, /itm_crash/u);

  assert.equal(acknowledgeItems({ repository, teamId: "t2", caller: "sess-codex-2", ids: ["itm_crash"] }).ok, true);
  assert.equal(
    acknowledgeItems({ repository, teamId: "t2", caller: "sess-codex-2", ids: ["itm_crash"] }).ok,
    true,
    "a second acknowledgment of the same id is a no-op, not a second protected action",
  );
  assert.equal(readTeam(repository, "t2").members[0].items[0].state, "acknowledged");
});

test("the loop guard answers pass-through once the turn was continued", async () => {
  teamWithItems("t3", "sess-codex-3", ["itm_loop"]);

  assert.equal((await run("stop", { session_id: "sess-codex-3", cwd: repository, turn_id: "turn-1" })).decision, "block");
  assert.deepEqual(await run("stop", { session_id: "sess-codex-3", cwd: repository, turn_id: "turn-1", stop_hook_active: true }), {});
});

test("a non-member and an empty inbox both remain pass-through", async () => {
  const stranger = await run("prompt-submit", { session_id: "sess-stranger", cwd: repository, turn_id: "turn-1", prompt: "hello" });

  assert.deepEqual(Object.keys(stranger.hookSpecificOutput).sort(), ["additionalContext", "hookEventName"]);
  assert.doesNotMatch(stranger.hookSpecificOutput.additionalContext, /Intercom has pending items/u);
  assert.deepEqual(await run("stop", { session_id: "sess-stranger", cwd: repository, turn_id: "turn-1" }), {});

  teamWithItems("t4", "sess-codex-4", []);

  const empty = await run("prompt-submit", { session_id: "sess-codex-4", cwd: repository, turn_id: "turn-2", prompt: "hello" });

  assert.doesNotMatch(empty.hookSpecificOutput.additionalContext, /Intercom has pending items/u);
  assert.deepEqual(await run("stop", { session_id: "sess-codex-4", cwd: repository, turn_id: "turn-2" }), {});
});
