/**
 * @module test/core/team/team-screen
 *
 * WS7-T1, T2 and T5: three members with state, proof, step and item age; the row
 * carries what the member's adapter observes; and a stale record reads unknown
 * with the time it has been silent.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-screen-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { assignStep } = await import("../../../tools/team/_assign.js");
const { bindMember, createTeam, readTeam, writeTeam } = await import("../_team-record.js");
const { item } = await import("../_team-items.js");
const { teamScreen } = await import("../_team-screen.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** A team of three: one bound and fresh, one stale, one still reserved. */
function team() {
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [
      { name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "docs-b", role: "docs", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "reviewer-c", role: "reviewer", host: "claude", runtime: "local", isolation: "shared" },
    ],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-a" });
  bindMember({ repository, teamId: "t1", name: "docs-b", host: "pi", runtime: "local", sessionId: "sess-b" });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });

  const record = readTeam(repository, "t1");
  const members = record.members.map((member) =>
    member.name === "docs-b"
      ? { ...member, updatedAt: Date.now() - 20 * 60_000, items: [{ ...item({ id: "itm_1", kind: "note", text: "x" }), at: Date.now() - 12 * 60_000 }] }
      : member,
  );

  writeTeam(repository, { ...record, members });
}

test("the screen lists three members with state, proof, step and item age", () => {
  team();

  const screen = teamScreen({ repository, teamId: "t1", home: join(home, "no-sessions") });

  assert.match(screen, /# Team: t1/u);
  assert.match(screen, /lead: `claude:lead-1`/u);
  assert.match(screen, /\*\*backend-a\*\* \(backend, pi\): `active`; WS1-T2 from `work\.md` \(`open`\)/u);
  assert.match(screen, /\*\*docs-b\*\*.*`unknown`, no event for 20 min/u, "a stale record says since when, and never reads free");
  assert.match(screen, /\*\*reviewer-c\*\* \(reviewer, claude\): `reserved`; no step; not bound to a session yet/u);
  assert.match(screen, /itm_1 \(note\): `pending`, undelivered for 12 min/u);
});

test("the row carries what the member's adapter observes", () => {
  const screen = teamScreen({ repository, teamId: "t1", home: join(home, "no-sessions") });

  assert.match(screen, /host says `\w+` \(proof: `(hook|transcript|none)`\)/u, "the adapter's answer is on the row");
});

test("a team that is not recorded says so", () => {
  assert.match(teamScreen({ repository, teamId: "ghost", home }), /no record carries that name/u);
  mkdirSync(join(home, "empty"), { recursive: true });
  writeFileSync(join(home, "empty", ".keep"), "", "utf8");
});

test("each row says what the member spent, or why nothing can be read", () => {
  const dir = join(home, ".pi", "agent", "sessions", `--${repository.replace(/^\//, "").replaceAll("/", "-")}--`);
  const row = JSON.stringify({
    type: "message",
    timestamp: "2026-12-09T10:00:00.000Z",
    message: { role: "assistant", model: "m", usage: { input: 900, output: 100, cost: { total: 0.25 } } },
  });
  const copilot = { name: "gate-d", role: "qa", host: "copilot", runtime: "local", isolation: "shared" };

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "sess-a.jsonl"), `${row}\n`, "utf8");

  const record = readTeam(repository, "t1");
  writeTeam(repository, { ...record, members: [...record.members, { ...copilot, sessionId: "sess-d", items: [], updatedAt: Date.now() }] });

  const screen = teamScreen({ repository, teamId: "t1", home });
  const piRow = screen.split("\n").find((line) => line.includes("**backend-a**"));
  const copilotRow = screen.split("\n").find((line) => line.includes("**gate-d**"));

  assert.match(piRow, /usage: 1 calls, 900 in \/ 100 out, \$0\.25/u, "the reader's numbers, on the member's own row");
  assert.match(piRow, /project tally, shared by 2 members/u, "two pi members share one reader, and the row says so");
  assert.match(copilotRow, /usage: no reader for copilot/u, "a host with no reader states the reason");
});

test("a Copilot member idle with an old pending item renders undelivered with its age, and a fresh one does not", () => {
  const now = 10_000_000;

  createTeam({
    repository,
    id: "t-copilot-screen",
    lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
    members: [{ name: "copilot-worker", role: "backend", host: "copilot", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "t-copilot-screen", name: "copilot-worker", host: "copilot", runtime: "local", sessionId: "11111111-2222-4333-8444-555555555555" });

  const record = readTeam(repository, "t-copilot-screen");
  writeTeam(repository, {
    ...record,
    members: record.members.map((member) => ({
      ...member,
      items: [
        { ...item({ id: "itm_old", kind: "assignment", text: "read itm_old" }, now), at: now - 11 * 60_000 },
        { ...item({ id: "itm_new", kind: "assignment", text: "read itm_new" }, now), at: now },
      ],
    })),
  });

  const screen = teamScreen({ repository, teamId: "t-copilot-screen", home, now });

  assert.match(screen, /itm_old \(assignment\): `pending`, undelivered for 11 min/u, "an old pending item is undelivered with its age");
  assert.match(screen, /itm_new \(assignment\): `pending`$/mu, "a fresh pending item is not yet undelivered");
  assert.doesNotMatch(screen, /itm_new.*undelivered/u);
});
