/** @module test/team/setup-join - reserve logical identities and bind native sessions only at join */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-team-join-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { runTeamAction } = await import("../../../tools/team/_actions.js");
const { readTeam, underPrefix } = await import("../index.js");

after(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  rmSync(home, { recursive: true, force: true });
});

function selection(name) {
  const repository = join(home, name);
  mkdirSync(repository);
  mkdirSync(join(repository, "w-pi"), { recursive: true });

  return {
    action: "setup",
    repository,
    teamId: name,
    lead: { host: "codex", runtime: "local" },
    members: [{ name: "architect-pi", role: "architect", host: "pi", isolation: "worktree", worktree: "w-pi" }],
  };
}

function reserve(name) {
  const args = selection(name);
  const saved = runTeamAction({ ...args, confirm: true });
  assert.equal(saved.isError, false, saved.text);

  return args;
}

test("the interview generates a team id and never requests native ids", () => {
  const args = selection("questions");
  delete args.teamId;
  delete args.members;
  const answer = JSON.parse(runTeamAction(args).text);

  assert.match(answer.teamId, /^team-[a-z0-9-]+$/u);
  assert.ok(answer.questions.every((question) => !["teamId", "leadSessionId", "leadRuntime", "memberRuntime"].includes(question.id)));
  assert.equal(answer.questions.find((question) => question.id === "memberPrefixes").required, false);
});

test("setup reserves an unbound lead and defaults role scope to the repository", () => {
  const args = reserve("reserved");
  const record = readTeam(args.repository, args.teamId);
  const result = JSON.parse(runTeamAction({ action: "setup", repository: args.repository, teamId: args.teamId }).text);

  assert.equal(record.lead.sessionId, null);
  assert.ok(result.leadBootstrap.includes("action=join"));
  assert.ok(result.leadBootstrap.includes("own native session"));
  assert.equal(record.members[0].sessionId, null);
});

test("the lead joins with its real native identity before it may assign", () => {
  const args = reserve("binding");
  const assign = { action: "assign", repository: args.repository, teamId: args.teamId, member: "architect-pi", plan: "feature", step: "WS1-T1" };
  assert.equal(runTeamAction({ ...assign, caller: "" }).isError, true);
  const joined = runTeamAction({ action: "join", repository: args.repository, teamId: args.teamId, host: "codex", runtime: "local", sessionId: "native-codex-session" });

  assert.equal(joined.isError, false, joined.text);
  assert.equal(readTeam(args.repository, args.teamId).lead.sessionId, "native-codex-session");
  assert.equal(runTeamAction({ ...assign, caller: "native-codex-session" }).isError, false);
  assert.deepEqual(readTeam(args.repository, args.teamId).members[0].assignment.prefixes, ["."]);
});

test("joining cannot replace a bound lead or claim another reserved host", () => {
  const args = reserve("namespace");
  const base = { action: "join", repository: args.repository, teamId: args.teamId, runtime: "local" };

  assert.equal(runTeamAction({ ...base, host: "pi", sessionId: "wrong-host" }).isError, true);
  assert.equal(runTeamAction({ ...base, host: "codex", sessionId: "real-lead" }).isError, false);
  assert.equal(runTeamAction({ ...base, host: "codex", sessionId: "other-lead" }).isError, true);
  assert.equal(readTeam(args.repository, args.teamId).lead.sessionId, "real-lead");
});

test("the repository scope includes root files and descendants but excludes outside paths", () => {
  for (const file of ["README.md", "src/app.js", "docs/reviews/result.md"]) {
    assert.equal(underPrefix(file, "."), true, file);
  }

  for (const file of ["../outside.js", "/tmp/outside.js", "src/../../outside.js"]) {
    assert.equal(underPrefix(file, "."), false, file);
  }
});
