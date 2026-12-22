/** Coverage edges for the team action dispatcher. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-actions-edges-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { runTeamAction } = await import("../_actions.js");
const { readTeam, writeTeam } = await import("../../../core/team/index.js");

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

function setup(name) {
  const repository = join(home, name);
  mkdirSync(repository);
  mkdirSync(join(repository, "w1"), { recursive: true });
  mkdirSync(join(repository, "w2"), { recursive: true });
  const args = {
    action: "setup",
    repository,
    teamId: name,
    lead: { host: "codex", runtime: "local" },
    members: [
      { name: "worker", role: "architect", host: "pi", isolation: "worktree", worktree: "w1" },
      { name: "worker2", role: "backend", host: "pi", isolation: "worktree", worktree: "w2" },
    ],
  };
  assert.equal(runTeamAction({ ...args, confirm: true }).isError, false);
  return args;
}

function joined(name) {
  const args = setup(name);
  const repository = args.repository;
  const lead = runTeamAction({ action: "join", repository, teamId: name, host: "codex", runtime: "local", sessionId: "lead-native" });
  assert.equal(lead.isError, false, lead.text);
  const member = runTeamAction({ action: "join", repository, teamId: name, member: "worker", host: "pi", runtime: "local", sessionId: "worker-native" });
  assert.equal(member.isError, false, member.text);
  const assigned = runTeamAction({ action: "assign", repository, teamId: name, caller: "lead-native", member: "worker", plan: "plan", step: "WS1-T1" });
  assert.equal(assigned.isError, false, assigned.text);
  return { repository, teamId: name, caller: "lead-native" };
}

test("invalid actions and malformed create or reassign refuse with a reason", () => {
  const repository = join(home, "repo-create");
  mkdirSync(repository);
  assert.match(runTeamAction({ action: "nope", repository }).text, /not a team action/u);
  assert.match(runTeamAction({ action: "create", repository }).text, /create needs/u);
  const created = runTeamAction({ action: "create", repository, teamId: "c1", lead: { host: "codex", runtime: "local", sessionId: "l" } });
  assert.equal(created.isError, false, created.text);
  assert.match(runTeamAction({ action: "reassign", repository, teamId: "c1", caller: "l", member: "ghost", to: "x" }).text, /reassign|no member|only the lead/u);
});

test("spawn covers missing records and optional arguments on both paths", () => {
  const repository = join(home, "repo-spawn");
  mkdirSync(repository);
  const base = { action: "spawn", repository, teamId: "missing", member: "ghost" };
  assert.equal(runTeamAction(base).isError, true);
  const args = setup("spawn-team");
  const withOptions = runTeamAction({
    action: "spawn",
    repository: args.repository,
    teamId: "spawn-team",
    member: "worker",
    worktree: "/tmp/wt",
    permission: "auto",
    surface: "cli",
  });
  const plain = runTeamAction({ action: "spawn", repository: args.repository, teamId: "spawn-team", member: "worker" });
  assert.equal(withOptions.isError, false, withOptions.text);
  assert.equal(plain.isError, false, plain.text);
});

test("submit, acknowledge, close and assign cover failure and success branches", () => {
  const { repository, teamId, caller } = joined("flow");
  assert.equal(runTeamAction({ action: "submit", repository, teamId, caller: "wrong", member: "worker", evidence: "e.md" }).isError, true);
  const submitted = runTeamAction({ action: "submit", repository, teamId, caller: "worker-native", member: "worker", evidence: "e.md", commit: "abc", changed: ["e.md"] });
  assert.equal(submitted.isError, false, submitted.text);
  assert.equal(readTeam(repository, teamId).members[0].assignment.commit, "abc");
  assert.equal(runTeamAction({ action: "acknowledge", repository, teamId, caller: "worker-native", ids: ["missing"] }).isError, true);
  const record = readTeam(repository, teamId);
  record.members[0].items = [{ id: "i1", kind: "note", text: "x", state: "delivered" }];
  writeTeam(repository, record);
  assert.equal(runTeamAction({ action: "acknowledge", repository, teamId, caller: "worker-native", ids: ["i1"] }).isError, false);
  const other = runTeamAction({ action: "assign", repository, teamId, caller, member: "worker2", plan: "plan2", step: "WS2-T1", planPath: join(repository, "missing.md") });
  assert.equal(other.isError, false, other.text);
  assert.equal(runTeamAction({ action: "close", repository, teamId, caller: "worker-native" }).isError, true);
  assert.equal(runTeamAction({ action: "close", repository, teamId, caller }).isError, false);
});

test("assign refusal branches cover missing team, non-lead and unknown member", () => {
  const repository = join(home, "repo-assign");
  mkdirSync(repository);
  assert.equal(runTeamAction({ action: "assign", repository, teamId: "none", caller: "c", member: "m", plan: "p", step: "s" }).isError, true);
  const args = joined("assign-team");
  const base = { action: "assign", repository: args.repository, teamId: "assign-team", caller: "wrong", member: "worker", plan: "p", step: "s" };
  assert.equal(runTeamAction(base).isError, true);
  assert.equal(runTeamAction({ ...base, caller: "lead-native", member: "ghost" }).isError, true);
  assert.equal(runTeamAction({ ...base, caller: "lead-native", member: "worker" }).isError, true);
});
