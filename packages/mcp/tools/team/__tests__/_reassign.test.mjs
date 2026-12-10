/**
 * @module test/tools/team/reassign
 *
 * WS7-T6 to T8: a step moves from a stale member once, the move keeps a note of
 * what the first worker touched, a second move is refused, and the revoked
 * generation cannot submit.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-reassign-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { assignStep, reassignStep, submitStep } = await import("../_assign.js");
const { bindMember, createTeam, readTeam } = await import("../../../core/team/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** A team of two workers where the first holds a submitted step. */
function team() {
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [
      { name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "backend-b", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
    ],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-a" });
  bindMember({ repository, teamId: "t1", name: "backend-b", host: "pi", runtime: "local", sessionId: "sess-b" });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });
  submitStep({ repository, teamId: "t1", caller: "sess-a", member: "backend-a", evidence: "docs/reviews/work.md", changed: ["src/api/users.js"] });
}

test("a stale member's step moves once, and the move keeps what the first worker touched", () => {
  team();

  const moved = reassignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", to: "backend-b" });

  assert.equal(moved.ok, true);

  const [first, second] = readTeam(repository, "t1").members;

  assert.equal(first.assignment.state, "revoked");
  assert.equal(first.assignment.reassignedTo, "backend-b");
  assert.equal(second.assignment.state, "open");
  assert.equal(second.assignment.generation, 2);
  assert.deepEqual(second.assignment.carried.changed, ["src/api/users.js"], "the note the lead reconciles from");
  assert.equal(second.assignment.carried.from, "backend-a");
});

test("a second reassignment of the same step is refused, and says to ask the person", () => {
  const again = reassignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-b", to: "backend-a" });

  assert.equal(again.ok, false);
  assert.match(again.reason, /already reassigned once; ask the person/u);
});

test("the revoked member cannot submit its old generation", () => {
  const stale = submitStep({ repository, teamId: "t1", caller: "sess-a", member: "backend-a", evidence: "e" });

  assert.equal(stale.ok, false);
  assert.match(stale.reason, /revoked generation|no open step/u);
});

test("only the lead reassigns, and an unknown member or target is refused", () => {
  createTeam({
    repository,
    id: "t2",
    lead: { host: "claude", runtime: "local", sessionId: "lead-2" },
    members: [{ name: "worker", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
  });
  assignStep({ repository, teamId: "t2", caller: "lead-2", member: "worker", plan: "w.md", step: "WS1-T1" });

  assert.match(reassignStep({ repository, teamId: "t2", caller: "sess-x", member: "worker", to: "worker" }).reason, /only the lead session/u);
  assert.match(reassignStep({ repository, teamId: "t2", caller: "lead-2", member: "ghost", to: "worker" }).reason, /holds no step/u);
  assert.match(reassignStep({ repository, teamId: "t2", caller: "lead-2", member: "worker", to: "ghost" }).reason, /no member named "ghost"/u);
});
