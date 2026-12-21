/** Coverage edges for the team core helpers. */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-edges-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
process.env.RULE_MCP_HOME = home;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { acknowledge, injectionFor, item, markDelivered, owedBy } = await import("../_team-items.js");
const { findTeamFile, readTeamFile, relativePath, teamProblems } = await import("../_team-file.js");
const { bindingRefusal, memberState, nativeKey } = await import("../_team-state.js");
const { bindMember, closeTeam, createTeam, endMember, memberStates, readTeam, writeTeam } = await import("../_team-record.js");
const { recordVerdict, revisionOf, staleVerdictRefusal } = await import("../_verdict.js");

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

const repo = join(home, "repo");
const known = new Set(["architect", "backend"]);
const lead = { host: "claude", runtime: "local", sessionId: "lead-1" };

test("item, owedBy, injection, delivery and acknowledge cover every state", () => {
  assert.throws(() => item({ id: "", kind: "note" }), /needs an id/u);
  assert.throws(() => item({ id: "i", kind: "bad" }), /item kind/u);
  const made = item({ id: "i", kind: "note" });
  assert.deepEqual({ text: made.text, from: made.from, state: made.state }, { text: "", from: null, state: "pending" });
  const old = { id: "a", kind: "note", text: "x\ny", state: "pending", at: 0 };
  const delivered = { id: "b", kind: "note", text: "z", state: "delivered", at: 20 };
  const done = { id: "c", kind: "note", text: "w", state: "completed", at: 20 };
  const member = { name: "m", items: [old, delivered, done] };
  assert.equal(owedBy(member, 700_000).length, 2);
  assert.equal(owedBy(member, 700_000)[0].undelivered, true);
  assert.equal(injectionFor([]), "");
  assert.match(injectionFor([{ id: "a", kind: "note", text: "x" }]), /- a \(note\): x/u);
  const marked = markDelivered(member, 5);
  assert.equal(marked.items[0].state, "delivered");
  assert.equal(marked.items[1].state, "delivered");
  assert.equal(acknowledge(member, "missing").ok, false);
  assert.equal(acknowledge(member, "c", 9).member, member);
  assert.equal(acknowledge({ name: "m" }, "x").ok, false);
  assert.equal(acknowledge(member, "a", 9).member.items[0].state, "acknowledged");
});

test("team file problems cover invalid shapes and missing files", () => {
  assert.deepEqual(teamProblems(null, known), ["not an object"]);
  assert.ok(teamProblems({}, known).includes("version is required"));
  assert.ok(teamProblems({ version: 1, roles: [] }, known).some((p) => p.includes("roles must be")));
  assert.ok(teamProblems({ version: 1, roles: { ghost: ["src"] } }, known).some((p) => p.includes("not in the persona catalog")));
  assert.ok(teamProblems({ version: 1, roles: { backend: [" "] } }, known).some((p) => p.includes("non-empty path prefixes")));
  assert.ok(teamProblems({ version: 1, roles: {}, members: [{ name: "", role: "x", isolation: "bad" }] }, known).length >= 3);
  assert.deepEqual(teamProblems({ version: 1, roles: {}, members: [{ name: "a", role: "backend", isolation: "shared" }] }, known), []);
  assert.equal(readTeamFile(join(home, "missing.json"), known).ok, false);
  assert.equal(findTeamFile(home), null);
  assert.equal(relativePath("/a", "/a/b/c"), "b/c");
});

test("team state and binding refusals cover defaults and overrides", () => {
  assert.equal(nativeKey(null), "");
  assert.equal(nativeKey({ host: "Pi", sessionId: "s" }), "pi:local:s");
  assert.equal(nativeKey({ runtime: "local", sessionId: "s" }), "");
  assert.equal(memberState({ state: "active", updatedAt: 0 }, 999_999_999).state, "unknown");
  assert.equal(memberState({ state: "weird" }).state, "unknown");
  assert.equal(memberState({ state: "reserved" }).state, "reserved");
  assert.equal(memberState({ endedAt: 1 }).state, "ended");
  assert.match(bindingRefusal({}, {}), /needs a host and a session/u);
  assert.match(bindingRefusal({ host: "claude", runtime: "local" }, { host: "pi", runtime: "local", sessionId: "s" }), /reserved for claude/u);
  assert.match(bindingRefusal({ host: "claude", runtime: "local", sessionId: "a" }, { host: "claude", runtime: "local", sessionId: "b" }), /bound to/u);
  assert.equal(bindingRefusal({ host: "claude", runtime: "local", sessionId: "a" }, { host: "claude", runtime: "local", sessionId: "a" }), null);
});

test("team record lifecycle and member defaults", () => {
  assert.throws(() => createTeam({ repository: "", id: "t", lead }), /needs a repository and an id/u);
  const record = createTeam({
    repository: repo,
    id: "t1",
    lead,
    members: [
      { name: "w", role: "backend", host: "pi", isolation: "worktree" },
      { name: "v", role: "backend", host: "pi", isolation: "worktree", worktree: "/w" },
    ],
  });
  assert.equal(record.members[0].runtime, "local");
  assert.equal(record.members[1].worktree, "/w");
  assert.equal(bindMember({ repository: repo, teamId: "t1", name: "nobody", host: "pi", sessionId: "s" }).ok, false);
  assert.equal(bindMember({ repository: repo, teamId: "t1", name: "w", host: "pi", sessionId: "s", worktree: "/wt" }).record.members[0].worktree, "/wt");
  assert.equal(endMember({ repository: repo, teamId: "t1", name: "w" }).ok, true);
  assert.equal(memberStates(record)[0].state, "reserved");
  assert.deepEqual(closeTeam({ repository: repo, teamId: "t1" }), { ok: true });
  assert.equal(readTeam(repo, "t1"), null);
  assert.deepEqual(memberStates(null), []);
  const empty = createTeam({ repository: repo, id: "t2", lead });
  assert.equal(writeTeam(repo, empty).id, "t2");
});

test("verdict refusal, revision and fail/pass branches", () => {
  assert.equal(revisionOf({ repository: repo, commit: " abc " }).startsWith("commit:abc"), true);
  assert.match(revisionOf({ repository: repo, paths: ["none"] }), /^paths:/u);
  assert.equal(staleVerdictRefusal({ repository: repo, assignment: {} }), "the step has no verdict; integration needs one");
  assert.match(recordVerdict({ repository: repo, teamId: "missing", caller: "c", member: "m", outcome: "pass", gate: "g", batchId: "b", next: "n" }).reason, /no team/u);
  createTeam({ repository: repo, id: "v1", lead, members: [{ name: "worker", role: "backend", host: "claude", isolation: "shared" }] });
  bindMember({ repository: repo, teamId: "v1", name: "worker", host: "claude", sessionId: "sess-w", worktree: undefined });
  const r = readTeam(repo, "v1");
  r.members[0].assignment = { plan: "p", step: "S", state: "submitted", changed: ["none"] };
  writeTeam(repo, r);
  const base = { repository: repo, teamId: "v1", caller: "lead", member: "worker", outcome: "pass", gate: "g", batchId: "b", next: "go", now: 5 };
  assert.match(recordVerdict({ ...base, member: "ghost" }).reason, /no member/u);
  assert.match(recordVerdict({ ...base, caller: "sess-w" }).reason, /not the author/u);
  assert.match(recordVerdict({ ...base, outcome: "maybe" }).reason, /a verdict is/u);
  assert.match(recordVerdict({ ...base, next: " " }).reason, /next/u);
  const failed = recordVerdict({ ...base, outcome: "fail" });
  assert.equal(failed.record.members[0].items.length, 1);
  const reopen = readTeam(repo, "v1");
  reopen.members[0].assignment.state = "submitted";
  writeTeam(repo, reopen);
  const passed = recordVerdict({ ...base, commit: "abc" });
  assert.equal(passed.ok, true);
  assert.equal(staleVerdictRefusal({ repository: repo, assignment: passed.record.members[0].assignment }), null);
  assert.match(staleVerdictRefusal({ repository: repo, assignment: { verdict: { revision: "paths:0" }, changed: [] } }), /changed after the verdict/u);
});

test("verdict refuses a step that is not submitted", () => {
  createTeam({ repository: repo, id: "v2", lead, members: [{ name: "w2", role: "backend", host: "claude", isolation: "shared" }] });
  assert.match(
    recordVerdict({ repository: repo, teamId: "v2", caller: "lead", member: "w2", outcome: "pass", gate: "g", batchId: "b", next: "n" }).reason,
    /holds no submitted step/u,
  );
});
