/**
 * @module test/tools/team/assign
 *
 * WS2-T1 and T4: the lead assigns one open step to one member, a second
 * assignment to that member is refused, and a caller who is not the lead gets a
 * refusal that names the lead.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-assign-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { bindMember, createTeam, readTeam, recordVerdict } = await import("../../../core/team/index.js");
const { assignStep, holdsStep, leadRefusal, submitStep } = await import("../_assign.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");
const lead = { host: "claude", runtime: "local", sessionId: "lead-1" };

/** A team of one lead and two reserved workers. */
function team(id) {
  return createTeam({
    repository,
    id,
    lead,
    members: [
      { name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "docs-b", role: "docs", host: "pi", runtime: "local", isolation: "worktree" },
    ],
  });
}

test("the lead assigns one open step, and the record keeps plan, step, member and prefixes", () => {
  team("t1");

  const assigned = assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "_intercom-adapters.md", step: "WS1-T1", prefixes: ["src/api/"] });

  assert.equal(assigned.ok, true);

  const member = readTeam(repository, "t1").members[0];

  assert.deepEqual(member.assignment, {
    plan: "_intercom-adapters.md",
    step: "WS1-T1",
    prefixes: ["src/api/"],
    by: "lead-1",
    at: member.assignment.at,
    state: "open",
  });
  assert.equal(holdsStep(member), true);
});

test("a second step for a member who holds one is refused, and the first stays", () => {
  const second = assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "other.md", step: "WS2-T3" });

  assert.equal(second.ok, false);
  assert.match(second.reason, /already holds WS1-T1/u, "the refusal names the step that is already open");
  assert.equal(readTeam(repository, "t1").members[0].assignment.step, "WS1-T1", "the first assignment survives");
});

test("another member may take a step while the first is busy", () => {
  const assigned = assignStep({ repository, teamId: "t1", caller: "lead-1", member: "docs-b", plan: "_intercom-adapters.md", step: "WS6-T4" });

  assert.equal(assigned.ok, true);
  assert.equal(assigned.record.members.filter((member) => holdsStep(member)).length, 2);
});

test("a caller who is not the lead is refused, and the refusal names the lead", () => {
  const stranger = assignStep({ repository, teamId: "t1", caller: "sess-pi-9", member: "docs-b", plan: "p.md", step: "WS3-T1" });
  const refusal = leadRefusal(readTeam(repository, "t1"), "close", "sess-pi-9");

  assert.equal(stranger.ok, false);
  assert.match(stranger.reason, /only the lead session \(lead-1\)/u);
  assert.match(refusal, /may close/u);
  assert.equal(leadRefusal(readTeam(repository, "t1"), "submit", "sess-pi-9"), null, "a worker may submit its own step");
});

test("an assignment writes one assignment item the member owes", () => {
  team("t2");

  assignStep({ repository, teamId: "t2", caller: "lead-1", member: "backend-a", plan: "_intercom-team.md", step: "WS4-T2" });

  const items = readTeam(repository, "t2").members[0].items;

  assert.equal(items.length, 1, "the assignment is the item the member pulls");
  assert.deepEqual(
    { id: items[0].id, kind: items[0].kind, plan: items[0].plan, step: items[0].step, from: items[0].from, state: items[0].state },
    { id: "WS4-T2", kind: "assignment", plan: "_intercom-team.md", step: "WS4-T2", from: "lead-1", state: "pending" },
  );
});

test("assigning the same step again leaves one item for that step", () => {
  team("t3");
  bindMember({ repository, teamId: "t3", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-a" });

  assignStep({ repository, teamId: "t3", caller: "lead-1", member: "backend-a", plan: "_intercom-team.md", step: "WS4-T2" });
  submitStep({ repository, teamId: "t3", caller: "sess-a", member: "backend-a", evidence: "docs/reviews/x.md" });
  recordVerdict({ repository, teamId: "t3", caller: "sess-b", member: "backend-a", outcome: "pass", gate: "node --test", batchId: "batch-1", next: "open the pull request" });

  const again = assignStep({ repository, teamId: "t3", caller: "lead-1", member: "backend-a", plan: "_intercom-team.md", step: "WS4-T2" });
  const items = readTeam(repository, "t3").members[0].items.filter((entry) => entry.id === "WS4-T2");

  assert.equal(again.ok, true, "a ready step may be assigned again");
  assert.equal(items.length, 1, "the step keeps one item, not one per assignment");
});

test("an unknown team and an unknown member are refused with their names", () => {
  assert.match(assignStep({ repository, teamId: "nope", caller: "lead-1", member: "x", plan: "p", step: "s" }).reason, /no team called "nope"/u);
  assert.match(assignStep({ repository, teamId: "t1", caller: "lead-1", member: "ghost", plan: "p", step: "s" }).reason, /no member named "ghost"/u);
});
