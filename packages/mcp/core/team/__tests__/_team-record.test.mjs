/**
 * @module test/core/team/team-record
 *
 * WS1-T5 to T9: a record under `team/` names the lead, the repository and the
 * members; a member is reserved before launch and bound to its native session;
 * a record nobody refreshes reads unknown; and closing removes the file.
 */

import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-record-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { bindMember, closeTeam, createTeam, endMember, memberStates, readTeam, teamFile } = await import("../_team-record.js");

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
const members = [
  { name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
  { name: "docs-b", role: "docs", host: "pi", runtime: "local", isolation: "worktree" },
];

test("a created team reserves its members before any process exists", () => {
  const record = createTeam({ repository, id: "team-1", lead, members });

  assert.ok(existsSync(teamFile(repository, "team-1")), "the record lives under team/ in the state directory");
  assert.equal(record.lead.sessionId, "lead-1");
  assert.equal(record.repository, repository);
  assert.deepEqual(
    record.members.map((member) => [member.name, member.state, member.sessionId]),
    [
      ["backend-a", "reserved", null],
      ["docs-b", "reserved", null],
    ],
    "a reserved member has no native session yet, and that is its state",
  );
});

test("a member is bound to the native session its host reports", () => {
  const bound = bindMember({ repository, teamId: "team-1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-pi-1" });

  assert.equal(bound.ok, true);
  assert.equal(readTeam(repository, "team-1").members[0].state, "active");
  assert.equal(readTeam(repository, "team-1").members[0].sessionId, "sess-pi-1");
});

test("a second host or runtime is another member, never an overwrite", () => {
  assert.throws(
    () => bindMember({ repository, teamId: "team-1", name: "backend-a", host: "claude", runtime: "local", sessionId: "sess-claude-1" }),
    /another member, not an overwrite/u,
  );

  assert.equal(readTeam(repository, "team-1").members[0].host, "pi", "the first binding survives the refusal");
});

test("a record nobody refreshes reads unknown, and only an event ends a member", () => {
  const record = readTeam(repository, "team-1");
  const stale = memberStates(record, Date.now() + 16 * 60 * 1000);

  assert.equal(record.members[1].state, "reserved", "a member that never started is reserved, not unknown");
  assert.equal(stale[0].state, "unknown", "an active member with no recent event proves nothing");

  endMember({ repository, teamId: "team-1", name: "backend-a" });

  const ended = memberStates(readTeam(repository, "team-1"), Date.now());

  assert.equal(ended[0].state, "ended", "an explicit event ends the member");
  assert.equal(ended[1].state, "reserved", "and says nothing about the other one");
});

test("two teams in one repository do not share a record", () => {
  createTeam({ repository, id: "team-2", lead: { ...lead, sessionId: "lead-2" }, members });

  assert.equal(readTeam(repository, "team-2").lead.sessionId, "lead-2");
  assert.equal(readTeam(repository, "team-1").lead.sessionId, "lead-1");
});

test("a team record written under an old directory key is still read", async () => {
  const { projectKey } = await import("rule-mcp-shared");
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const subdir = join(repository, "packages", "api");
  const legacyDir = join(home, "state", "team", projectKey(subdir));

  mkdirSync(legacyDir, { recursive: true });
  writeFileSync(join(legacyDir, "old.json"), JSON.stringify({ id: "old" }), "utf8");

  assert.equal(readTeam(subdir, "old")?.id, "old", "a record keyed by the hook cwd is a fallback");
});

test("closing removes the record and leaves the other team alone", () => {
  closeTeam({ repository, teamId: "team-2" });

  assert.equal(readTeam(repository, "team-2"), null);
  assert.ok(readTeam(repository, "team-1"), "the other team is untouched");
});
