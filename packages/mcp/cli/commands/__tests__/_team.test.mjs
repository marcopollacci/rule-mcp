/**
 * @module test/cli/commands/team
 *
 * WS5-T5 and T12: `team spawn --dry-run` prints every command and starts
 * nothing, `team status` prints the screen with the state and the undelivered
 * age, and a repository with no team says so.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-cli-team-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { teamSpawnCommand, teamStatusCommand } = await import("../_team.js");
const { bindMember, createTeam, item, readTeam, writeTeam } = await import("../../../core/team/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** Capture what a command writes to stdout and stderr. */
function capture(run) {
  const out = [];
  const err = [];
  const log = console.log;
  const error = console.error;

  console.log = (text) => out.push(String(text));
  console.error = (text) => err.push(String(text));

  try {
    const code = run();

    return { code, out: out.join("\n"), err: err.join("\n") };
  } finally {
    console.log = log;
    console.error = error;
  }
}

/** A repository with a roster, one bound member and one owed item. */
function repo() {
  mkdirSync(join(repository, ".context"), { recursive: true });
  writeFileSync(
    join(repository, ".context", "team.json"),
    JSON.stringify({
      version: 1,
      roles: { backend: ["src/api/"] },
      members: [{ name: "backend-a", role: "backend", host: "claude", isolation: "worktree", setup: "pnpm install" }],
    }),
    "utf8",
  );
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "claude", runtime: "local", isolation: "worktree" }],
  });
}

test("spawn --dry-run prints every command and starts nothing", () => {
  repo();

  const { code, out } = capture(() => teamSpawnCommand({ projectDir: repository, dryRun: true }));

  assert.equal(code, 0);
  assert.match(out, /^claude --bg --name backend-a /u, "the command is printed as an argv a person can read");
  assert.match(out, /action=join/u, "and it carries the bootstrap");
  assert.doesNotMatch(out, /started as pid/u, "nothing started");
});

test("a member already bound is reported and not started", () => {
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "claude", runtime: "local", sessionId: "sess-1" });

  const { code, err } = capture(() => teamSpawnCommand({ projectDir: repository, dryRun: true }));

  assert.equal(code, 0, "one member's refusal is not the command's failure");
  assert.match(err, /already bound/u);
});

test("status prints the member, its state and an undelivered item with its age", () => {
  const record = readTeam(repository, "t1");
  const members = record.members.map((member) => ({ ...member, items: [{ ...item({ id: "itm_1", kind: "note", text: "x" }), at: Date.now() - 11 * 60_000 }] }));

  writeTeam(repository, { ...record, members });

  const { code, out } = capture(() => teamStatusCommand({ projectDir: repository }));

  assert.equal(code, 0);
  assert.match(out, /# Team t1/u);
  assert.match(out, /lead: claude:lead-1/u);
  assert.match(out, /- backend-a \(backend, claude\): `active`, no step/u);
  assert.match(out, /itm_1 \(note\): `pending`, undelivered for 11 min/u);
});

test("a repository with no team says so and fails", () => {
  const empty = mkdtempSync(join(tmpdir(), "rule-mcp-cli-team-empty-"));
  const { code, err } = capture(() => teamStatusCommand({ projectDir: empty }));

  rmSync(empty, { recursive: true, force: true });

  assert.equal(code, 1);
  assert.match(err, /no team is recorded/u);
});
