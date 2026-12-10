/**
 * @module test/core/team/perimeter
 *
 * WS3-T1 to T6: a member writes inside its prefixes and passes, writes outside
 * and is asked, a member with no assignment is asked and the reason names the
 * lead, the lead is asked inside a worker's prefix, and a session that belongs to
 * no team is untouched.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-perimeter-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { assignStep } = await import("../../../tools/team/_assign.js");
const { bindMember, createTeam } = await import("../_team-record.js");
const { perimeterVerdict, teamOfSession } = await import("../_perimeter.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");
const file = (path) => join(repository, path);

/** A team with one bound worker that holds WS1-T2 over `src/api/`. */
function team() {
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-pi-1" });
}

test("a member writes inside its prefixes and passes", () => {
  team();
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });

  const found = teamOfSession(repository, "sess-pi-1");
  const verdict = perimeterVerdict({ found, file: file("src/api/users.js"), root: repository });

  assert.equal(verdict.decision, "allow");
  assert.match(verdict.reason, /inside src\/api\//u);
});

test("a write outside the prefixes is asked, and the reason names the step and the prefixes", () => {
  const verdict = perimeterVerdict({ found: teamOfSession(repository, "sess-pi-1"), file: file("docs/plans/x.md"), root: repository });

  assert.equal(verdict.decision, "ask");
  assert.match(verdict.reason, /WS1-T2/u);
  assert.match(verdict.reason, /src\/api\//u);
  assert.match(verdict.reason, /lead-1/u);
});

test("a member with no assignment is asked on every write, and the reason says so", () => {
  createTeam({
    repository,
    id: "t2",
    lead: { host: "claude", runtime: "local", sessionId: "lead-2" },
    members: [{ name: "docs-b", role: "docs", host: "pi", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "t2", name: "docs-b", host: "pi", runtime: "local", sessionId: "sess-pi-2" });

  const verdict = perimeterVerdict({ found: teamOfSession(repository, "sess-pi-2"), file: file("docs/a.md"), root: repository });

  assert.equal(verdict.decision, "ask");
  assert.match(verdict.reason, /no assignment/u);
  assert.match(verdict.reason, /lead-2/u);
});

test("the lead is asked inside a prefix a worker holds", () => {
  const inside = perimeterVerdict({ found: teamOfSession(repository, "lead-1"), file: file("src/api/users.js"), root: repository });
  const outside = perimeterVerdict({ found: teamOfSession(repository, "lead-1"), file: file("README.md"), root: repository });

  assert.equal(inside.decision, "ask");
  assert.match(inside.reason, /backend-a/u, "the reason names the member that holds the path");
  assert.equal(outside.decision, "allow");
});

test("a session that belongs to no team is untouched", () => {
  assert.equal(teamOfSession(repository, "sess-unknown"), null);
  assert.deepEqual(perimeterVerdict({ found: null, file: file("src/api/users.js"), root: repository }), {
    decision: "allow",
    reason: "this session belongs to no team, so no perimeter applies",
  });
});

test("a revoked assignment is not a permission to write inside the old prefixes", async () => {
  const { reassignStep } = await import("../../../tools/team/_reassign.js");

  createTeam({
    repository,
    id: "t3",
    lead: { host: "claude", runtime: "local", sessionId: "lead-3" },
    members: [
      { name: "worker-old", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "worker-new", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
    ],
  });
  bindMember({ repository, teamId: "t3", name: "worker-old", host: "pi", runtime: "local", sessionId: "sess-old" });
  bindMember({ repository, teamId: "t3", name: "worker-new", host: "pi", runtime: "local", sessionId: "sess-new" });
  assignStep({ repository, teamId: "t3", caller: "lead-3", member: "worker-old", plan: "w.md", step: "WS2-T1", prefixes: ["src/api/"] });

  reassignStep({ repository, teamId: "t3", caller: "lead-3", member: "worker-old", to: "worker-new" });

  const verdict = perimeterVerdict({ found: teamOfSession(repository, "sess-old"), file: file("src/api/users.js"), root: repository });

  assert.equal(verdict.decision, "ask", "the old holder writes nothing after the step moved");
  assert.match(verdict.reason, /reassigned to worker-new/u);
});
