/**
 * @module test/tools/team/plan-gates
 *
 * WS2-T5 to T7: the role a step proposes, the HARD edge that stops an assignment,
 * and a submission that carries its evidence.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-gates-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { bindMember, createTeam, readTeam } = await import("../../../core/team/index.js");
const { assignStep, hardEdgeRefusal, proposeRole, submitStep } = await import("../_assign.js");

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

/** A repository with one plan, its team file and a team record. */
function repo({ plan = "WS1-T2 Wire `src/api/users.js` to the new store.", edges = "", dependencyOpen = true } = {}) {
  mkdirSync(plans, { recursive: true });
  mkdirSync(join(repository, ".context"), { recursive: true });
  writeFileSync(join(repository, ".context", "team.json"), JSON.stringify({ version: 1, roles: { backend: ["src/api/"], docs: ["docs/"] }, members: [] }), "utf8");
  writeFileSync(
    join(plans, "_work.md"),
    ["# Work", "", "Status: `planned`", "", "## Dependency graph", "", `Depends on: ${edges || "-"}`, "", "```text", "WS1", "```", "", "## WS1", "", `- [ ] ${plan}`, ""].join(
      "\n",
    ),
    "utf8",
  );

  if (edges) {
    writeFileSync(
      join(plans, "_gate.md"),
      [
        "# Gate",
        "",
        "Status: `in-progress`",
        "",
        "## Dependency graph",
        "",
        "Depends on: -",
        "",
        "```text",
        "WS1",
        "```",
        "",
        "## WS1",
        "",
        `- [${dependencyOpen ? " " : "x"}] WS1-T1 The gate step.`,
        "",
      ].join("\n"),
      "utf8",
    );
  }

  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
  });

  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-pi-1" });
}

test("a step whose paths one role owns proposes that role", () => {
  repo();

  assert.equal(proposeRole({ repository, planPath: join(plans, "_work.md"), step: "WS1-T2" }), "backend");
});

test("a step that names no path, or names two roles' paths, proposes nothing", () => {
  repo();
  writeFileSync(join(plans, "_work2.md"), "# Work 2\n\n## WS1\n\n- [ ] WS1-T5 Decide the naming, then touch `src/api/a.js` and `docs/b.md`.\n", "utf8");

  assert.equal(proposeRole({ repository, planPath: join(plans, "_work2.md"), step: "WS1-T5" }), null, "two roles claim the paths, so nothing is proposed");
  assert.equal(proposeRole({ repository, planPath: join(plans, "_work.md"), step: "WS9-T9" }), null, "a step the plan does not hold proposes nothing");
});

test("a plan with a HARD edge that is not met yields no step to assign", () => {
  repo({ edges: "`gate` (HARD)" });

  assert.match(hardEdgeRefusal({ repository, plan: "work" }), /waits for gate/u);

  writeFileSync(
    join(plans, "_gate.md"),
    "# Gate\n\nStatus: `done`\n\n## Dependency graph\n\nDepends on: -\n\n```text\nWS1\n```\n\n## WS1\n\n- [x] WS1-T1 The gate step.\n",
    "utf8",
  );

  assert.equal(hardEdgeRefusal({ repository, plan: "work" }), null, "the edge is met once the gate closes");
});

test("a submission records the evidence, the commit and the changed paths", () => {
  repo();
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });

  const submitted = submitStep({
    repository,
    teamId: "t1",
    caller: "sess-pi-1",
    member: "backend-a",
    evidence: "docs/reviews/work.md",
    commit: "abc1234",
    changed: ["src/api/users.js"],
  });

  assert.equal(submitted.ok, true);

  const assignment = readTeam(repository, "t1").members[0].assignment;

  assert.equal(assignment.state, "submitted");
  assert.equal(assignment.evidence, "docs/reviews/work.md");
  assert.equal(assignment.commit, "abc1234");
  assert.deepEqual(assignment.changed, ["src/api/users.js"]);
});

test("a submission from another session, or with no step, is refused", () => {
  repo();
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2" });

  assert.match(submitStep({ repository, teamId: "t1", caller: "sess-other", member: "backend-a", evidence: "e" }).reason, /bound to sess-pi-1/u);

  submitStep({ repository, teamId: "t1", caller: "sess-pi-1", member: "backend-a", evidence: "e" });

  assert.match(submitStep({ repository, teamId: "t1", caller: "sess-pi-1", member: "backend-a", evidence: "e2" }).reason, /no open step to submit/u);
});
