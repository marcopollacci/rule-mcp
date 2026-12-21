/**
 * @module test/core/team/verdict
 *
 * WS6-T1, T2, T3 and T4: a verdict records the batch, the gate and the one
 * instruction for the peer - the shape the sidecar plan writes once - plus the
 * revision it read; a path that changed after it makes it stale at integration; a
 * fail hands the step back as a new item; a pass makes it ready for the lead.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-verdict-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { assignStep } = await import("../../../tools/team/_assign.js");
const { bindMember, createTeam, readTeam, writeTeam } = await import("../_team-record.js");
const { recordVerdict, staleVerdictRefusal, revisionOf } = await import("../_verdict.js");
const { submitStep } = await import("../../../tools/team/_assign.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** A worker with a submitted step over one real file, and a reviewer bound too. */
function submitted() {
  mkdirSync(join(repository, "src/api"), { recursive: true });
  writeFileSync(join(repository, "src/api/users.js"), "export const a = 1;\n");

  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [
      { name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "reviewer-a", role: "reviewer", host: "pi", runtime: "local", isolation: "worktree" },
    ],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-1" });
  bindMember({ repository, teamId: "t1", name: "reviewer-a", host: "pi", runtime: "local", sessionId: "sess-2" });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });
  submitStep({ repository, teamId: "t1", caller: "sess-1", member: "backend-a", evidence: "docs/reviews/work.md", changed: ["src/api/users.js"] });
}

test("a pass records the gate, the batch and a revision, and makes the step ready", () => {
  submitted();

  const recorded = recordVerdict({
    repository,
    teamId: "t1",
    caller: "sess-2",
    member: "backend-a",
    outcome: "pass",
    gate: "pnpm test",
    batchId: "batch-1",
    next: "run `pnpm test` and answer with the diff",
  });

  assert.equal(recorded.ok, true);

  const assignment = readTeam(repository, "t1").members[0].assignment;

  assert.equal(assignment.state, "ready");
  assert.equal(assignment.verdict.gate, "pnpm test");
  assert.equal(assignment.verdict.batchId, "batch-1");
  assert.match(assignment.verdict.revision, /^paths:[0-9a-f]{16}$/u);
  assert.equal(staleVerdictRefusal({ repository, assignment }), null, "an unchanged tree keeps its verdict");
});

test("a verdict on paths that changed after it is stale at integration", () => {
  writeFileSync(join(repository, "src/api/users.js"), "export const a = 2;\n");

  const assignment = readTeam(repository, "t1").members[0].assignment;

  assert.match(staleVerdictRefusal({ repository, assignment }), /changed after the verdict/u);
});

test("worktree mode uses the commit as the revision", () => {
  assert.equal(revisionOf({ repository, paths: ["src/api/users.js"], commit: "abc1234" }), "commit:abc1234");
});

test("a fail hands the step back as a new item, and a member cannot review its own work", () => {
  writeFileSync(join(repository, "src/api/users.js"), "export const a = 1;\n");

  const record = readTeam(repository, "t1");
  const members = record.members.map((entry) => (entry.name === "backend-a" ? { ...entry, assignment: { ...entry.assignment, state: "submitted" } } : entry));

  writeTeam(repository, { ...record, members });

  const failed = recordVerdict({
    repository,
    teamId: "t1",
    caller: "sess-2",
    member: "backend-a",
    outcome: "fail",
    gate: "pnpm lint",
    batchId: "batch-2",
    next: "fix the two lint errors and submit again",
  });

  assert.equal(failed.ok, true, "a submitted step is reviewable");

  const after = readTeam(repository, "t1").members[0];

  assert.equal(after.assignment.state, "open", "a fail returns the step to its worker");
  assert.equal(after.items.at(-1).kind, "verdict", "and adds the failure as an item");
  assert.match(after.items.at(-1).text, /pnpm lint failed/u);
  assert.match(after.items.at(-1).text, /fix the two lint errors/u, "the instruction reaches the worker, not only the record");

  const own = recordVerdict({ repository, teamId: "t1", caller: "sess-1", member: "backend-a", outcome: "pass", gate: "x", batchId: "batch-3", next: "none" });

  assert.match(own.reason, /auditor is not the author/u);
});
