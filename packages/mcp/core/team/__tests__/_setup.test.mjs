/** @module test/team/setup - team selection, preview and reservation through the public tool action */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-team-setup-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { runTeamAction } = await import("../../../tools/team/_actions.js");
const { readTeam, teamFile } = await import("../index.js");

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

const repository = join(home, "repo");
mkdirSync(repository);
mkdirSync(join(repository, "w-qa"));
mkdirSync(join(repository, "w-arch"));
const selection = {
  teamId: "project",
  lead: { host: "codex", runtime: "local", sessionId: "codex-real-id" },
  roles: { architect: ["src/"], qa: ["docs/reviews/"] },
  members: [
    { name: "architect-pi", role: "architect", host: "pi", isolation: "worktree", worktree: "w-arch" },
    { name: "qa-opencode", role: "qa", host: "opencode", isolation: "worktree", worktree: "w-qa" },
  ],
};

const call = (args = {}) => runTeamAction({ action: "setup", repository, ...args });
const result = (args) => {
  const answer = call(args);
  assert.equal(answer.isError, false, answer.text);

  return JSON.parse(answer.text);
};

test("setup returns selectable questions without writing a roster or a team", () => {
  const answer = result({});
  assert.equal(answer.phase, "interview");
  assert.ok(answer.questions.find((question) => question.id === "memberRole").options.includes("architect"));
  assert.ok(answer.questions.find((question) => question.id === "memberHost").options.includes("opencode"));
  assert.equal(existsSync(join(repository, ".context/team.json")), false);
  assert.equal(readTeam(repository, "project"), null);
});

test("a complete selection is previewed before any write", () => {
  const answer = result(selection);
  assert.equal(answer.phase, "preview");
  assert.equal(answer.record, undefined);
  assert.equal(existsSync(join(repository, ".context/team.json")), false);
  assert.equal(readTeam(repository, "project"), null);
});

test("confirmed setup saves the roster, reserves both hosts and returns join bootstraps", () => {
  const answer = result({ ...selection, confirm: true });
  const roster = JSON.parse(readFileSync(join(repository, ".context/team.json"), "utf8"));
  assert.equal(answer.phase, "saved");
  assert.deepEqual(roster.roles, selection.roles);
  assert.equal(readTeam(repository, "project").members[0].state, "reserved");
  assert.equal(readTeam(repository, "project").members[1].sessionId, null);
  assert.ok(answer.bootstraps[1].text.includes("member=qa-opencode"));
  assert.ok(answer.bootstraps[1].text.includes(`repository=${answer.record.repository}`));
  assert.ok(answer.bootstraps[1].text.includes("rule_tool_impersonation"));
});

test("an existing team is reusable and is never overwritten by another selection", () => {
  const file = teamFile(repository, "project");
  const before = readFileSync(file, "utf8");
  assert.equal(result({ teamId: "project" }).phase, "existing");
  assert.equal(call({ ...selection, confirm: true }).isError, true);
  assert.equal(readFileSync(file, "utf8"), before);
});

test("invalid selections write nothing", () => {
  const invalid = [
    { teamId: "../project" },
    { lead: { ...selection.lead, host: "unknown" } },
    { members: [selection.members[0], selection.members[0]] },
    { members: [selection.members[0], { ...selection.members[0], name: " architect-pi " }] },
    { members: [{ ...selection.members[0], host: "unknown" }] },
    { members: [{ ...selection.members[0], isolation: "worktree" }] },
    { roles: { architect: ["../outside"], qa: ["docs/reviews/"] } },
    { roles: {} },
  ];

  for (const [index, change] of invalid.entries()) {
    const root = join(home, `invalid-${index}`);
    mkdirSync(root);
    const answer = runTeamAction({ action: "setup", repository: root, ...selection, ...change, confirm: true });
    assert.equal(answer.isError, true, JSON.stringify(change));
    assert.equal(existsSync(join(root, ".context/team.json")), false);
  }
});

test("a confirmed roster change preserves unrelated project configuration", () => {
  const root = join(home, "existing-roster");
  mkdirSync(join(root, ".context"), { recursive: true });
  mkdirSync(join(root, "w-qa"), { recursive: true });
  mkdirSync(join(root, "w-arch"), { recursive: true });
  writeFileSync(join(root, ".context/team.json"), JSON.stringify({ version: 1, roles: {}, members: [], note: "owner setting" }));
  const answer = runTeamAction({ action: "setup", repository: root, ...selection, confirm: true });
  assert.equal(answer.isError, false, answer.text);
  assert.equal(JSON.parse(readFileSync(join(root, ".context/team.json"), "utf8")).note, "owner setting");
});

test("worktree members retain their selected directory in the team record", () => {
  const root = join(home, "worktree-team");
  const worktree = join(home, "worker-tree");
  mkdirSync(root);
  mkdirSync(worktree);
  const answer = runTeamAction({ action: "setup", repository: root, ...selection, members: [{ ...selection.members[0], isolation: "worktree", worktree }], confirm: true });
  assert.equal(answer.isError, false, answer.text);
  assert.ok(readTeam(root, "project").members[0].worktree.endsWith("worker-tree"));
});

test("a malformed roster and a missing project are refused without writing", () => {
  const root = join(home, "malformed");
  mkdirSync(join(root, ".context"), { recursive: true });
  const file = join(root, ".context/team.json");
  writeFileSync(file, "{invalid");
  assert.equal(runTeamAction({ action: "setup", repository: root, ...selection, confirm: true }).isError, true);
  assert.equal(readFileSync(file, "utf8"), "{invalid");
  const missing = join(home, "does-not-exist");

  assert.equal(runTeamAction({ action: "setup", repository: missing, ...selection, confirm: true }).isError, true);
  assert.equal(existsSync(missing), false);
});
