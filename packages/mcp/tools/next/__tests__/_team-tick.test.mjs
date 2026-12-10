/**
 * @module test/tools/next/team-tick
 *
 * WS6-T7: a step a team member holds is ticked only when its assignment is
 * `ready`, which means a verdict passed and nothing changed after it.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-tick-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { completeStep } = await import("../_complete.js");
const { assignStep } = await import("../../team/_assign.js");
const { bindMember, createTeam, readTeam, writeTeam } = await import("../../../core/team/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");
const plans = join(repository, "docs", "plans");

/** A repository with one plan, one evidence file and one assigned step. */
function repo({ state = "submitted" } = {}) {
  mkdirSync(plans, { recursive: true });
  writeFileSync(join(repository, "evidence.md"), "# evidence\n", "utf8");
  writeFileSync(
    join(plans, "_work.md"),
    ["# Work", "", "Status: `in-progress`", "", "## Dependency graph", "", "Depends on: -", "", "```text", "WS1", "```", "", "## WS1", "", "- [ ] WS1-T1 The step.", ""].join("\n"),
    "utf8",
  );

  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-1" });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T1" });

  const record = readTeam(repository, "t1");

  writeTeam(repository, { ...record, members: record.members.map((member) => ({ ...member, assignment: { ...member.assignment, state } })) });
}

test("a submitted step is not ticked, and the refusal names the state and the member", () => {
  repo({ state: "submitted" });

  const result = completeStep(repository, { want: "WS1-T1", evidence: "evidence.md" });

  assert.equal(result.status, "refused");
  assert.match(result.message, /held by backend-a in team t1 and its state is submitted/u);
  assert.match(result.message, /after the verdict passed and the integration ran/u);
});

test("a ready step is ticked against its evidence", () => {
  repo({ state: "ready" });

  const result = completeStep(repository, { want: "WS1-T1", evidence: "evidence.md" });

  assert.equal(result.status, "ticked");
  assert.equal(result.id, "WS1-T1");
});

test("a step no team holds keeps the ordinary tick", () => {
  repo({ state: "ready" });
  rmSync(join(home, "state"), { recursive: true, force: true });

  assert.equal(completeStep(repository, { want: "WS1-T1", evidence: "evidence.md" }).status, "ticked");
});

test("the tick completes the items the step carried, and marks the assignment too", async () => {
  repo({ state: "ready" });
  const { item } = await import("../../../core/team/_team-items.js");
  const record = readTeam(repository, "t1");
  const members = record.members.map((member) => ({ ...member, items: [item({ id: "itm_1", kind: "assignment", text: "do it", step: "WS1-T1" })] }));

  writeTeam(repository, { ...record, members });

  const result = completeStep(repository, { want: "WS1-T1", evidence: "evidence.md" });
  const after = readTeam(repository, "t1").members[0];

  assert.equal(result.status, "ticked");
  assert.equal(after.items[0].state, "completed", "the item reaches its last state, not a skipped one");
  assert.equal(after.assignment.state, "completed");
});
