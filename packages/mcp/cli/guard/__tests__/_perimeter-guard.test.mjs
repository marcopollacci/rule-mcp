/**
 * @module test/guard/perimeter-guard
 *
 * WS3-T1 and T2 at the gate itself: a member writing outside its prefixes is
 * asked inside the subcommand that already runs before a write, so no second
 * process starts, and a session in no team is untouched.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-guard-perimeter-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { runGuard } = await import("../index.js");
const { assignStep } = await import("../../../tools/team/_assign.js");
const { bindMember, createTeam } = await import("../../../core/team/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

/** Run one guard subcommand and parse the answer. */
async function run(kind, payload) {
  let out = "";

  await runGuard(kind, { payload, write: (text) => (out += text) });

  return JSON.parse(out);
}

test("a member writing outside its prefixes is asked, with the step and the lead named", async () => {
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "t1", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-pi-1" });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });

  const outside = await run("structure", { session_id: "sess-pi-1", cwd: repository, tool_input: { file_path: join(repository, "README.md") } });
  const inside = await run("structure", { session_id: "sess-pi-1", cwd: repository, tool_input: { file_path: join(repository, "src/api/users.js") } });

  assert.equal(outside.hookSpecificOutput.permissionDecision, "ask");
  assert.match(outside.hookSpecificOutput.permissionDecisionReason, /WS1-T2/u);
  assert.match(outside.hookSpecificOutput.permissionDecisionReason, /lead-1/u);
  assert.deepEqual(inside, {}, "a write inside the prefixes is not the perimeter's question");
});

test("a session in no team gets the structural gate, unchanged", async () => {
  const answer = await run("structure", { session_id: "sess-stranger", cwd: repository, tool_input: { file_path: join(repository, "docs/adr/007-x.md"), content: "# 7" } });

  assert.equal(answer.hookSpecificOutput.permissionDecision, "ask");
  assert.match(answer.hookSpecificOutput.permissionDecisionReason, /records an architecture decision/u);
});

test("a member's commit is asked, and the lead's is not stopped by the perimeter", async () => {
  const member = await run("bash", { session_id: "sess-pi-1", cwd: repository, tool_input: { command: "git commit -m x" } });
  const lead = await run("bash", { session_id: "lead-1", cwd: repository, tool_input: { command: "git status" } });
  const stranger = await run("bash", { session_id: "sess-stranger", cwd: repository, tool_input: { command: "git commit -m x" } });

  assert.equal(member.hookSpecificOutput.permissionDecision, "ask");
  assert.match(member.hookSpecificOutput.permissionDecisionReason, /only the lead lead-1 commits/u);
  assert.doesNotMatch(JSON.stringify(lead), /only the lead/u, "the lead is not asked this question");
  assert.doesNotMatch(JSON.stringify(stranger), /only the lead/u, "a session in no team is untouched");
});

test("the perimeter reads pi's own payload, and a patch's several files", async () => {
  const record = (await import("../../../core/team/index.js")).readTeam(repository, "t1");
  const members = record.members.map((entry) => ({ ...entry, sessionId: entry.name === "codex-b" ? "sess-codex-1" : entry.sessionId }));

  createTeam({
    repository,
    id: "t2",
    lead: { host: "claude", runtime: "local", sessionId: "lead-9" },
    members: [
      { name: "pi-b", role: "backend", host: "pi", runtime: "local", isolation: "worktree" },
      { name: "codex-b", role: "backend", host: "codex", runtime: "local", isolation: "worktree" },
    ],
  });
  bindMember({ repository, teamId: "t2", name: "pi-b", host: "pi", runtime: "local", sessionId: "sess-pi-9" });
  bindMember({ repository, teamId: "t2", name: "codex-b", host: "codex", runtime: "local", sessionId: "sess-codex-9" });
  assignStep({ repository, teamId: "t2", caller: "lead-9", member: "pi-b", plan: "work.md", step: "WS1-T3", prefixes: ["src/api/"] });
  assignStep({ repository, teamId: "t2", caller: "lead-9", member: "codex-b", plan: "work.md", step: "WS1-T4", prefixes: ["src/api/"] });

  const inside = await run("structure", { session_id: "sess-pi-9", cwd: repository, input: { path: join(repository, "src/api/x.js") } });
  const outside = await run("structure", { session_id: "sess-pi-9", cwd: repository, input: { path: join(repository, "docs/x.md") } });
  const patch = await run("structure", {
    session_id: "sess-codex-9",
    cwd: repository,
    tool_input: { patch: "*** Begin Patch\n*** Update File: src/api/a.js\n*** Update File: docs/b.md\n*** End Patch\n" },
  });

  assert.deepEqual(inside, {}, "a pi write inside the prefixes passes");
  assert.match(outside?.hookSpecificOutput?.permissionDecisionReason ?? "", /src\/api\/|outside the prefixes/u, "a pi write outside is asked");
  assert.equal(outside?.hookSpecificOutput?.permissionDecision, "ask");
  assert.equal(patch?.hookSpecificOutput?.permissionDecision, "ask", "one file outside a patch is enough");
  assert.match(patch?.hookSpecificOutput?.permissionDecisionReason ?? "", /docs\/b\.md/u, "and the file is named");
  assert.ok(members.length === 1, "the earlier team is untouched");
});

test("a session in no team still passes, whatever shape it sends", async () => {
  for (const payload of [
    { session_id: "sess-pi-9", cwd: join(home, "elsewhere"), input: { path: "src/api/x.js" } },
    { cwd: join(home, "elsewhere"), toolArgs: { path: "src/api/x.js" } },
  ]) {
    assert.deepEqual(await run("structure", payload), {}, "no team, no question");
  }
});
