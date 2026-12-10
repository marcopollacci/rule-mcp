/**
 * @module test/guard/pull-guard
 *
 * WS4-T3 to T5 at the gate: a member's prompt carries its owed items, its turn
 * end continues once, and a session in no team keeps the pass-through rule.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-guard-pull-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { runGuard } = await import("../index.js");
const { bindMember, createTeam, item, readTeam, writeTeam } = await import("../../../core/team/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** Run one guard subcommand and parse its answer. */
async function run(kind, payload) {
  let out = "";

  await runGuard(kind, { payload, write: (text) => (out += text) });

  return JSON.parse(out);
}

/** A team whose one member holds two items. */
function teamWithItems() {
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "claude", runtime: "local", isolation: "shared" }],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "claude", runtime: "local", sessionId: "sess-1" });

  const record = readTeam(repository, "t1");
  const members = record.members.map((member) => ({
    ...member,
    items: [item({ id: "itm_1", kind: "assignment", text: "read WS1-T2" }), item({ id: "itm_2", kind: "note", text: "the gate is red" })],
  }));

  writeTeam(repository, { ...record, members });
}

test("a member's prompt carries its owed items, and a second prompt does not repeat them", async () => {
  teamWithItems();

  const first = await run("prompt-submit", { session_id: "sess-1", cwd: repository, prompt: "continue" });
  const second = await run("prompt-submit", { session_id: "sess-1", cwd: repository, prompt: "continue" });

  assert.match(first.hookSpecificOutput.additionalContext, /itm_1 \(assignment\)/u);
  assert.match(first.hookSpecificOutput.additionalContext, /itm_2 \(note\)/u);
  assert.doesNotMatch(second.hookSpecificOutput.additionalContext, /itm_1/u, "an injected item is not injected again");
  assert.deepEqual(
    readTeam(repository, "t1").members[0].items.map((entry) => entry.state),
    ["delivered", "delivered"],
  );
});

test("a member's turn end continues once, and the loop guard stops the second", async () => {
  const first = await run("stop", { session_id: "sess-1", cwd: repository });
  const second = await run("stop", { session_id: "sess-1", cwd: repository, stop_hook_active: true });

  assert.equal(first.decision, "block", "the documented continuation shape for a member with an owed item");
  assert.match(first.reason, /itm_1/u);
  assert.deepEqual(second, {}, "a turn this hook already continued is not continued again");
});

test("a session in no team keeps the pass-through rule", async () => {
  assert.deepEqual(await run("stop", { session_id: "sess-stranger", cwd: repository }), {});
  assert.doesNotMatch((await run("prompt-submit", { session_id: "sess-stranger", cwd: repository })).hookSpecificOutput.additionalContext ?? "", /Intercom has pending items/u);
});
