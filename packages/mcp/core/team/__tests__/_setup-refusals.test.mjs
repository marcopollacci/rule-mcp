/** @module test/core/team/setup-refusals - what setup and the startup hook refuse or ignore */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-team-refusals-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };

process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;

const { createTeam, readTeam, startupBind } = await import("../index.js");
const { teamSetup } = await import("../_setup.js");
const { bindingRefusal, memberState, sharedTreeRefusal } = await import("../_team-state.js");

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

const lead = { host: "claude" };
const worker = { name: "worker", role: "architect", host: "claude", isolation: "shared" };
const setup = (change) => teamSetup({ repository: home, teamId: "checked", lead, members: [worker], ...change });

test("setup names each problem of a selection", () => {
  const cases = [
    [{ teamId: "bad id" }, /teamId must start/u],
    [{ lead: { host: "unknown" } }, /lead needs a supported host/u],
    [{ lead: { host: "claude", runtime: " " } }, /lead needs a supported host/u],
    [{ members: [] }, /at least one member/u],
    [{ roles: { architect: ["../out"] } }, /without traversal/u],
    [{ roles: { architect: ["/etc"] } }, /without traversal/u],
    [{ members: [worker, worker] }, /duplicate member name: worker/u],
    [{ members: [{ ...worker, host: "unknown" }] }, /worker needs a supported host/u],
    [{ members: [{ ...worker, runtime: "" }] }, /worker needs a supported host/u],
    [{ roles: { architect: [] } }, /worker needs writable path prefixes/u],
    [{ members: [{ ...worker, isolation: "worktree" }] }, /existing worktree directory/u],
    [{ members: [{ ...worker, isolation: "worktree", worktree: "missing" }] }, /existing worktree directory/u],
  ];

  for (const [change, reason] of cases) {
    const answer = setup(change);

    assert.equal(answer.ok, false, String(reason));
    assert.match(answer.reason, reason);
  }

  assert.equal(setup({}).phase, "preview", "the selection the cases start from is valid");
});

test("setup needs a directory and never overwrites a team", () => {
  const file = join(home, "file.txt");

  writeFileSync(file, "");
  assert.match(teamSetup().reason, /Repository is required/u);
  assert.equal(teamSetup({ repository: file }).ok, false);

  createTeam({ repository: home, id: "taken", lead });
  assert.match(setup({ teamId: "taken" }).reason, /already exists/u);
});

test("the startup hook binds one reserved member and guesses at none", () => {
  const member = (name, runtime) => ({ ...worker, name, ...(runtime && { runtime }) });
  const session = { repository: home, host: "Claude", sessionId: "startup-refusals-session" };

  assert.equal(startupBind(), null, "nothing to bind");
  assert.equal(startupBind({ ...session, host: "" }), null, "no host");
  assert.equal(startupBind({ ...session, sessionId: " " }), null, "no session");

  createTeam({ repository: home, id: "pair", lead, members: [member("a"), member("b")] });
  assert.equal(startupBind(session), null, "two candidates name no member");
  assert.equal(startupBind({ ...session, runtime: "remote" }), null, "another runtime is another member");

  createTeam({ repository: home, id: "single", lead, members: [member("c", "cloud")] });
  assert.equal(startupBind({ ...session, runtime: "cloud" }).ok, true);
  assert.equal(readTeam(home, "single").members[0].sessionId, session.sessionId);
});

test("a state and a refusal hold on incomplete records", () => {
  assert.equal(memberState({ state: "invented", updatedAt: 5 }, 10).state, "unknown");
  assert.equal(memberState(null, 10).state, "unknown");
  assert.equal(sharedTreeRefusal(), null, "no member asks for nothing");
  assert.equal(sharedTreeRefusal({ isolation: "shared" }), null, "an unknown host is judged by validation");
  assert.match(sharedTreeRefusal({ isolation: "shared", host: "pi" }), /^a pi member asks/u);
  assert.match(bindingRefusal({}, {}), /needs a host and a session id/u);
  assert.match(bindingRefusal({ host: "pi" }, { host: "claude", sessionId: "x" }), /reserved for pi:local/u);
  assert.match(bindingRefusal({ host: "pi", sessionId: "a" }, { host: "pi", sessionId: "b" }), /bound to pi:local:a/u);
  assert.equal(bindingRefusal({ host: "pi" }, { host: "PI", sessionId: "x" }), null);
});
