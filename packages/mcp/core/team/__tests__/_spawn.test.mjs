/**
 * @module test/core/team/spawn
 *
 * WS5-T2, T3 and T6, plus WS4-T8: an argument list from a roster row, the
 * bootstrap that names team and role with no slash command, the flags the row
 * names and no others, and the nudge that carries an id.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { bootstrapFor, deliverNudge, spawnPlan } from "../_spawn.js";

const row = (overrides = {}) => ({ name: "backend-a", role: "backend", host: "claude", isolation: "worktree", sessionId: null, ...overrides });

test("the command is an argument list, and the bootstrap names team, role and the first call", () => {
  const plan = spawnPlan({ member: row(), teamId: "t1", worktree: "w1" });

  assert.equal(plan.ok, true);
  assert.equal(plan.command, "claude");
  assert.ok(Array.isArray(plan.args), "an array, never a shell string");
  assert.deepEqual(plan.args.slice(0, 3), ["--bg", "--name", "backend-a"]);
  assert.match(plan.bootstrap, /backend member of team t1/u);
  assert.match(plan.bootstrap, /action=join/u);
  assert.doesNotMatch(plan.bootstrap, /\/(rule|team|planning)\b/u, "no slash command: a command in a prompt runs nothing");
});

test("a claude worker starts as a background session that stays alive, with the bootstrap as its prompt", () => {
  const plan = spawnPlan({ member: row(), teamId: "t1", worktree: "w1", permission: "acceptEdits", settings: ["/tmp/s.json"] });

  assert.equal(plan.args[0], "--bg", "a -p worker answers one turn and exits, so the lead cannot reach it again");
  assert.equal(
    plan.args.some((arg) => arg === "-p" || arg === "--print"),
    false,
    "Claude Code rejects --bg combined with -p",
  );
  assert.equal(plan.args.at(-1), plan.bootstrap, "the prompt is the positional argument, after every flag");
});

test("the bootstrap names the arguments join reads, and a claude worker is told where its session id is", () => {
  const claude = spawnPlan({ member: row(), teamId: "t1" }).bootstrap;
  const pi = spawnPlan({ member: row({ host: "pi" }), teamId: "t1" }).bootstrap;

  for (const key of ["action=join", "teamId=t1", "member=backend-a", "host=claude", "sessionId="]) {
    assert.ok(claude.includes(key), key);
  }

  assert.doesNotMatch(claude, /caller=/u, "join reads sessionId; a caller argument binds nothing");
  assert.match(claude, /CLAUDE_CODE_SESSION_ID/u);
  assert.match(pi, /host=pi/u);
  assert.doesNotMatch(pi, /CLAUDE_CODE_SESSION_ID/u, "only the host that documents the variable is told about it");
});

test("only the flags the roster names are passed", () => {
  const bare = spawnPlan({ member: row(), teamId: "t1" });
  const named = spawnPlan({ member: row(), teamId: "t1", permission: "acceptEdits", settings: ["/tmp/s.json"] });

  assert.equal(
    bare.args.some((arg) => arg === "--permission-mode"),
    false,
    "the spawner adds no permission of its own",
  );
  assert.equal(named.args[named.args.indexOf("--permission-mode") + 1], "acceptEdits");
  assert.equal(named.args[named.args.indexOf("--settings") + 1], "/tmp/s.json");
});

test("a worktree flag is passed only to the host that documents it", () => {
  assert.ok(spawnPlan({ member: row(), teamId: "t1", worktree: "w1" }).args.includes("--worktree"));
  assert.equal(
    spawnPlan({ member: row({ host: "pi" }), teamId: "t1", worktree: "w1" }).args.some((arg) => arg === "--worktree"),
    false,
    "pi has no worktree flag",
  );
});

test("a member already bound to a session is refused, and an unknown host is refused", () => {
  assert.match(spawnPlan({ member: row({ sessionId: "sess-1" }), teamId: "t1" }).reasons.join(" "), /already bound/u);
  assert.match(spawnPlan({ member: row({ host: "devin" }), teamId: "t1" }).reasons.join(" "), /no spawn entry/u);
});

test("a setup command the roster names travels in the bootstrap", () => {
  assert.match(bootstrapFor({ teamId: "t1", name: "worker", role: "docs", setup: "pnpm install" }), /pnpm install/u);
  assert.doesNotMatch(bootstrapFor({ teamId: "t1", name: "worker", role: "docs" }), /Setup the roster/u);
});

test("the nudge carries the item id, and only when the lead shares the host", () => {
  const same = deliverNudge({ record: { lead: { host: "claude" } }, member: { host: "claude" }, itemId: "itm_1" });

  assert.match(same, /itm_1/u);
  assert.doesNotMatch(same, /rule_tool|read WS|acknowledge the/u, "no instruction text travels in a nudge");
  assert.equal(deliverNudge({ record: { lead: { host: "pi" } }, member: { host: "claude" }, itemId: "itm_1" }), "", "another host gets no nudge");
});

test("a reviewer that holds the step, or is already bound, is refused", async () => {
  const { reviewRefusal } = await import("../_spawn.js");

  const record = {
    members: [
      { name: "backend-a", sessionId: "sess-1", assignment: { step: "WS1-T2", plan: "work.md", state: "submitted" } },
      { name: "reviewer-a", sessionId: "sess-2", assignment: undefined },
      { name: "reviewer-b", sessionId: null, assignment: undefined },
    ],
  };

  assert.match(reviewRefusal({ record, member: { name: "backend-a" }, step: "WS1-T2" }), /holds WS1-T2/u, "the holder cannot review it");
  assert.match(reviewRefusal({ record, member: { name: "reviewer-a" }, step: "WS1-T2" }), /already a bound session/u, "a reviewer is a new session");
  assert.equal(reviewRefusal({ record, member: { name: "reviewer-b" }, step: "WS1-T2" }), null, "an unbound session that never held the step may review");
});

test("a desktop worker gets an instruction, not a command", async () => {
  const { spawnPlan: plan } = await import("../_spawn.js");
  const desktop = plan({ member: row(), teamId: "t1", worktree: "w1", surface: "desktop" });

  assert.equal(desktop.ok, true);
  assert.equal("command" in desktop, false, "the app has no argv to build");
  assert.match(desktop.instruction, /Start a new claude session in the desktop app on the worktree at w1/u);
  assert.match(desktop.instruction, /Name it "backend-a"/u);
  assert.match(desktop.instruction, /joins with a tool call/u);
  assert.match(desktop.instruction, /action=join/u, "the bootstrap travels in the instruction");
});

test("integration is refused until one worktree branch is ready and the gates are named", async () => {
  const { integrationRefusal } = await import("../_spawn.js");
  const worker = (overrides = {}) => ({
    name: "backend-a",
    isolation: "worktree",
    worktree: "w1",
    assignment: { step: "WS6-T5", plan: "_intercom-team.md", state: "ready" },
    ...overrides,
  });
  const record = (members) => ({ members });
  const gates = ["pnpm test", "pnpm census:check"];

  assert.equal(integrationRefusal({ record: record([worker()]), member: worker(), gates }), null, "one ready worktree branch with gates may merge");
  assert.match(integrationRefusal({ record: record([worker()]), member: worker({ isolation: "shared" }), gates }), /worktree/u, "a shared-directory worker has no branch to merge");
  assert.match(integrationRefusal({ record: record([worker()]), member: worker({ worktree: null }), gates }), /worktree/u, "no worktree, no branch");
  assert.match(integrationRefusal({ record: record([worker()]), member: worker({ assignment: undefined }), gates }), /ready/u, "no assignment is nothing to integrate");
  assert.match(
    integrationRefusal({ record: record([worker()]), member: worker({ assignment: { step: "WS6-T5", state: "submitted" } }), gates }),
    /ready/u,
    "a submitted step waits for its verdict",
  );
  assert.match(
    integrationRefusal({ record: record([worker(), worker({ name: "docs-b", worktree: "w2" })]), member: worker(), gates }),
    /docs-b/u,
    "a second ready branch is refused and named, one branch at a time",
  );
  assert.match(integrationRefusal({ record: record([worker()]), member: worker(), gates: [] }), /gate/u, "no gate named, no merge");
  assert.match(integrationRefusal({ record: record([worker()]), member: worker() }), /gate/u, "the gates must be named");
});

test("a codex worker gets codex exec argv and no Claude flag", () => {
  const plan = spawnPlan({ member: row({ host: "codex", isolation: "shared" }), teamId: "t1" });

  assert.equal(plan.ok, true);
  assert.equal(plan.command, "codex");
  assert.equal(plan.args[0], "exec", "Codex non-interactive entry is the exec subcommand");
  assert.equal(plan.args.at(-1), plan.bootstrap, "the bootstrap is the positional prompt, pushed last");

  for (const flag of ["-p", "-n", "--permission-mode", "--settings", "--bg", "--worktree"]) {
    assert.equal(plan.args.includes(flag), false, `no Claude flag ${flag}`);
  }
});

test("a codex worker carries only the roster settings the native help documents", () => {
  const plan = spawnPlan({
    member: row({ host: "codex", isolation: "shared", sandbox: "workspace-write", cd: "/work/w1", model: "gpt-5-codex" }),
    teamId: "t1",
  });

  assert.equal(plan.ok, true);
  assert.deepEqual(plan.args.slice(0, 6), ["exec", "--sandbox", "workspace-write", "--cd", "/work/w1", "--model"]);
  assert.equal(plan.args[6], "gpt-5-codex");
});

test("a codex spawn refuses an undocumented flag combination and a native session id", () => {
  const unsafe = spawnPlan({ member: row({ host: "codex", isolation: "shared", sandbox: "full-auto" }), teamId: "t1" });
  const permission = spawnPlan({ member: row({ host: "codex", isolation: "shared" }), teamId: "t1", permission: "acceptEdits" });
  const settings = spawnPlan({ member: row({ host: "codex", isolation: "shared" }), teamId: "t1", settings: ["/tmp/s.json"] });
  const preset = spawnPlan({ member: row({ host: "codex", isolation: "shared", sessionId: "01a299d6-52bc-7143-abc7-767bc7ac4902" }), teamId: "t1" });

  assert.equal(unsafe.ok, false, "a sandbox mode the native help does not list is refused");
  assert.match(unsafe.reasons.join(" "), /sandbox/u);
  assert.match(permission.reasons.join(" "), /permission/u, "the Claude permission flag has no Codex equivalent in this builder");
  assert.match(settings.reasons.join(" "), /settings/u);
  assert.match(preset.reasons.join(" "), /already bound/u, "a user-selected native id is refused");
});

test("the Codex startup identity fixture pins the payload keys startupBind reads", async () => {
  const { mkdtempSync, readFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { createTeam, readTeam, startupBind } = await import("../index.js");
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/codex-startup-payload.json", import.meta.url), "utf8"));
  const sandbox = mkdtempSync(join(tmpdir(), "rule-mcp-codex-startup-"));
  const repository = join(sandbox, "repo");
  const previousHome = process.env.HOME;
  const previousState = process.env.RULE_MCP_HOME;

  process.env.HOME = sandbox;
  process.env.RULE_MCP_HOME = sandbox;

  try {
    createTeam({
      repository,
      id: "t-startup",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "codex-worker", role: "backend", host: "codex", runtime: "local", isolation: "worktree" }],
    });

    const bound = startupBind({ repository, host: "codex", sessionId: fixture.session_id });

    assert.equal(bound?.ok, true, "the fixture session_id is the identity startupBind binds");
    assert.equal(readTeam(repository, "t-startup").members[0].sessionId, fixture.session_id);
  } finally {
    process.env.HOME = previousHome;
    process.env.RULE_MCP_HOME = previousState;
  }
});

test("an opencode worker gets opencode run argv from the roster and no Claude flag", () => {
  const member = row({ host: "opencode", isolation: "worktree", session: "ses_ws11t3", agent: "build", worktree: "w3" });
  const plan = spawnPlan({ member, teamId: "t1" });

  assert.equal(plan.ok, true);
  assert.equal(plan.command, "opencode");
  assert.deepEqual(plan.args.slice(0, 9), ["run", "--session", "ses_ws11t3", "--title", "backend-a", "--agent", "build", "--worktree", "w3"]);
  assert.equal(plan.args.at(-1), plan.bootstrap, "the bootstrap is the positional message, pushed last");
  assert.equal(plan.args.includes("--auto"), false, "no auto approval unless the owner chose it");

  for (const flag of ["-p", "-n", "--permission-mode", "--settings", "--bg"]) {
    assert.equal(plan.args.includes(flag), false, `no Claude flag ${flag}`);
  }
});

test("opencode --auto appears only when the roster carries the explicit owner choice", () => {
  const chosen = spawnPlan({ member: row({ host: "opencode", isolation: "worktree", session: "ses_ws11t3", agent: "build", auto: true }), teamId: "t1" });
  const vague = spawnPlan({ member: row({ host: "opencode", isolation: "worktree", session: "ses_ws11t3", agent: "build", auto: "yes" }), teamId: "t1" });

  assert.equal(chosen.ok, true);
  assert.equal(chosen.args.includes("--auto"), true, "the owner-chosen auto is passed");
  assert.equal(vague.ok, true);
  assert.equal(vague.args.includes("--auto"), false, "a non-boolean value is not the owner choice");
});

test("an opencode spawn refuses the Claude flag combinations", () => {
  const permission = spawnPlan({ member: row({ host: "opencode", isolation: "worktree", session: "ses_ws11t3" }), teamId: "t1", permission: "acceptEdits" });
  const settings = spawnPlan({ member: row({ host: "opencode", isolation: "worktree", session: "ses_ws11t3" }), teamId: "t1", settings: ["/tmp/s.json"] });

  assert.equal(permission.ok, false);
  assert.match(permission.reasons.join(" "), /permission/u);
  assert.equal(settings.ok, false);
  assert.match(settings.reasons.join(" "), /settings/u);
});

test("a copilot worker gets its own argv and refuses the trust flags", () => {
  const uuid = "11111111-2222-4333-8444-555555555555";
  const member = row({ host: "copilot", isolation: "worktree", session: uuid });
  const plan = spawnPlan({ member, teamId: "t1" });

  assert.equal(plan.ok, true);
  assert.equal(plan.command, "copilot");
  assert.equal(plan.args[0], "--prompt", "Copilot's non-interactive entry is --prompt");
  assert.equal(plan.args[1], plan.bootstrap);
  assert.equal(plan.args[plan.args.indexOf("--session-id") + 1], uuid);
  assert.equal(plan.args[plan.args.indexOf("--name") + 1], "backend-a");

  for (const flag of ["--permission-mode", "--settings", "--bg", "--worktree"]) {
    assert.equal(plan.args.includes(flag), false, `no Claude flag ${flag}`);
  }

  for (const flag of ["--trust-folder", "--allow-all", "--yolo"]) {
    const refused = spawnPlan({ member, teamId: "t1", extraFlags: [flag] });

    assert.equal(refused.ok, false, `${flag} is refused in the same call`);
    assert.equal(refused.reasons.join(" ").includes(flag), true, "the refusal names the flag");
  }
});
