/**
 * WS10-T1, Codex portability gates: pending membership before native identity,
 * cross-project join refusal, and the startup identity bound before any
 * protected action reads the member.
 */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-portability-"));
const previousHome = process.env.HOME;
const previousProfile = process.env.USERPROFILE;
const previousState = process.env.RULE_MCP_HOME;
process.env.HOME = home;
process.env.USERPROFILE = home;
process.env.RULE_MCP_HOME = home;

const { bindMember, createTeam, memberStates, readTeam, startupBind, teamOfSession } = await import("../index.js");

after(() => {
  process.env.HOME = previousHome;
  if (previousProfile === undefined) {
    delete process.env.USERPROFILE;
  } else {
    process.env.USERPROFILE = previousProfile;
  }
  if (previousState === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousState;
  }
  rmSync(home, { recursive: true, force: true });
});

const UUID = "01a299d6-52bc-7143-abc7-767bc7ac4902";
const lead = { host: "pi", runtime: "local", sessionId: "pi-lead-1" };

/** One Codex rollout whose session_meta names its project. */
function codexRollout(id, projectDir) {
  const dir = join(home, ".codex", "sessions", "2026", "12", "21");

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `rollout-2026-12-21T10-00-00-${id}.jsonl`),
    `${JSON.stringify({ type: "session_meta", payload: { id, cwd: projectDir, originator: "codex_exec", cli_version: "0.174.0" } })}\n`,
    "utf8",
  );
}

function team(repository, id) {
  return createTeam({
    repository,
    id,
    lead,
    members: [{ name: "codex-worker", role: "backend", host: "codex", runtime: "local", isolation: "worktree" }],
  });
}

test("a reserved member with no native session answers reserved and never active", () => {
  const repository = join(home, "repo-reserved");
  const record = team(repository, "t-reserved");

  assert.equal(record.members[0].sessionId, null, "nothing native exists yet");
  assert.equal(memberStates(record)[0].state, "reserved", "a reserved member stays reserved");
  assert.equal(teamOfSession(repository, "codex-worker"), null, "a member name is not a session id");
});

test("a Codex session whose rollout belongs to another project is refused at join", () => {
  const repository = join(home, "repo-this");
  const other = join(home, "repo-other");
  team(repository, "t-cross");
  codexRollout(UUID, other);

  assert.throws(
    () => bindMember({ repository, teamId: "t-cross", name: "codex-worker", host: "codex", sessionId: UUID }),
    new RegExp(other.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u"),
    "the refusal names the project the session actually belongs to",
  );
  assert.equal(readTeam(repository, "t-cross").members[0].sessionId, null, "the refused join binds nothing");
});

test("the startup identity binds the reserved member before a protected action reads it", () => {
  const repository = join(home, "repo-start");
  team(repository, "t-start");
  codexRollout(UUID, repository);

  const bound = startupBind({ repository, host: "codex", sessionId: UUID });

  assert.equal(bound?.ok, true, "the session start binds the one reserved codex member");
  assert.equal(teamOfSession(repository, UUID)?.member?.name, "codex-worker", "a protected action now reads the member");
  assert.equal(memberStates(readTeam(repository, "t-start"))[0].state, "active");
});

test("a codex member in shared isolation is refused until human confirmation exists", async () => {
  const { setupProblems } = await import("../_setup-validation.js");
  const repository = join(home, "repo-shared");
  const member = { name: "codex-shared", role: "backend", host: "codex", runtime: "local", isolation: "shared" };

  assert.throws(
    () => createTeam({ repository, id: "t-shared", lead, members: [member] }),
    (error) => /human-confirmation/u.test(error.message) && /blocking encoder is not that behavior/u.test(error.message),
    "create refuses a shared codex member and names what is missing",
  );

  const problems = setupProblems({ repository, teamId: "t-shared", lead, roles: { backend: ["src/"] }, members: [member] }).join(" ");

  assert.match(problems, /human-confirmation/u, "setup validation refuses the same row");
  assert.match(problems, /blocking encoder is not that behavior/u);
});

test("a codex worktree member and a shared member of another host stay accepted", async () => {
  const { setupProblems } = await import("../_setup-validation.js");
  const repository = join(home, "repo-allowed");
  const codex = { name: "codex-tree", role: "backend", host: "codex", runtime: "local", isolation: "worktree", worktree: "w1" };

  mkdirSync(join(repository, "w1"), { recursive: true });

  assert.equal(
    setupProblems({ repository, teamId: "t-allowed", lead, roles: { backend: ["src/"] }, members: [codex] }).some((problem) => /human-confirmation/u.test(problem)),
    false,
    "a worktree codex member is accepted",
  );
  assert.equal(
    setupProblems({
      repository,
      teamId: "t-allowed",
      lead,
      roles: { backend: ["src/"] },
      members: [{ name: "codex-tree", role: "backend", host: "codex", runtime: "local", isolation: "worktree", worktree: "w1" }],
    }).length,
    0,
  );

  const created = createTeam({
    repository,
    id: "t-claude-shared",
    lead,
    members: [{ name: "claude-shared", role: "backend", host: "claude", runtime: "local", isolation: "shared" }],
  });

  assert.equal(created.members[0].isolation, "shared", "another host keeps its shared isolation");
});
