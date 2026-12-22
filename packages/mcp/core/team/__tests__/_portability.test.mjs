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
    new RegExp(other.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`), "u"),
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

test("sessionProjectDir answers an OpenCode session's own directory, and nothing for an unknown session", async () => {
  const { sessionProjectDir } = await import("../../agents/transcripts/_sessions.js");
  const id = "ses_ws11_dir";
  const dir = join(home, ".local", "share", "opencode", "storage", "session", "proj_1");

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.json`), JSON.stringify({ id, directory: "/projects/opencode-a" }));

  assert.equal(sessionProjectDir({ agent: "opencode", sessionId: id, home }), "/projects/opencode-a");
  assert.equal(sessionProjectDir({ agent: "opencode", sessionId: "ses_missing", home }), undefined);
});

test("a reserved OpenCode member binds the caller-chosen id and its worktree", async () => {
  const { createOpencodeAdapter } = await import("../../agents/peers/_opencode.js");
  const { fakeRuntime } = await import("../../agents/peers/__tests__/_opencode.fixture.mjs");
  const repository = join(home, "repo-opencode");
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    createTeam({
      repository,
      id: "t-open",
      lead,
      worktree: "w2",
      members: [{ name: "opencode-worker", role: "backend", host: "opencode", runtime: "local", isolation: "worktree" }],
    });

    const claimed = await adapter.claim({ id: "ses_ws11t1", title: "opencode-worker", projectDir: repository, role: "backend", peer: "pi-lead-1" });

    assert.equal(claimed.ok, true);

    const dir = join(home, ".local", "share", "opencode", "storage", "session", "proj_open");

    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "ses_ws11t1.json"), JSON.stringify({ id: "ses_ws11t1", directory: repository }));

    const bound = bindMember({ repository, teamId: "t-open", name: "opencode-worker", host: "opencode", runtime: "local", sessionId: claimed.sessionId, worktree: "w2" });
    const member = bound.record.members[0];

    assert.equal(member.sessionId, "ses_ws11t1", "the caller-chosen id is the bound identity");
    assert.equal(member.state, "active");
    assert.equal(member.worktree, "w2", "the worktree is bound explicitly");
  } finally {
    await runtime.close();
  }
});

test("a join whose OpenCode session lives in another project is refused and names it", () => {
  const repository = join(home, "repo-opencode-other");
  const elsewhere = "/projects/opencode-elsewhere";
  const dir = join(home, ".local", "share", "opencode", "storage", "session", "proj_other");

  createTeam({
    repository,
    id: "t-cross-open",
    lead,
    members: [{ name: "opencode-worker", role: "backend", host: "opencode", runtime: "local", isolation: "worktree" }],
  });

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "ses_ws11_elsewhere.json"), JSON.stringify({ id: "ses_ws11_elsewhere", directory: elsewhere }));

  assert.throws(
    () => bindMember({ repository, teamId: "t-cross-open", name: "opencode-worker", host: "opencode", sessionId: "ses_ws11_elsewhere" }),
    new RegExp(elsewhere.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`), "u"),
    "the refusal names the project the session belongs to",
  );
  assert.equal(readTeam(repository, "t-cross-open").members[0].sessionId, null);
});

test("an opencode member in shared isolation is refused because no write gate is enforced", async () => {
  const { setupProblems } = await import("../_setup-validation.js");
  const repository = join(home, "repo-open-shared");
  const member = { name: "opencode-shared", role: "backend", host: "opencode", runtime: "local", isolation: "shared" };

  assert.throws(
    () => createTeam({ repository, id: "t-open-shared", lead, members: [member] }),
    (error) => /write gate is enforced/u.test(error.message) && /OpenCode/u.test(error.message),
    "create refuses a shared opencode member and names the missing write gate",
  );

  const problems = setupProblems({ repository, teamId: "t-open-shared", lead, roles: { backend: ["src/"] }, members: [member] }).join(" ");

  assert.match(problems, /write gate is enforced/u, "setup validation refuses the same row");
});

test("an opencode member with worktree isolation is accepted", async () => {
  const { setupProblems } = await import("../_setup-validation.js");
  const repository = join(home, "repo-open-tree");
  const member = { name: "opencode-tree", role: "backend", host: "opencode", runtime: "local", isolation: "worktree", worktree: "w9" };

  mkdirSync(join(repository, "w9"), { recursive: true });

  assert.equal(
    setupProblems({ repository, teamId: "t-open-tree", lead, roles: { backend: ["src/"] }, members: [member] }).length,
    0,
    "a worktree opencode member passes setup validation",
  );

  const created = createTeam({ repository, id: "t-open-tree", lead, members: [member] });

  assert.equal(created.members[0].isolation, "worktree");
});

test("sessionProjectDir follows the session's current directory after a move or worktree switch", async () => {
  const { sessionProjectDir } = await import("../../agents/transcripts/_sessions.js");
  const id = "ses_ws11_move";
  const file = join(home, ".local", "share", "opencode", "storage", "session", "proj_move", `${id}.json`);

  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, JSON.stringify({ id, directory: "/projects/before-move" }));
  assert.equal(sessionProjectDir({ agent: "opencode", sessionId: id, home }), "/projects/before-move");

  writeFileSync(file, JSON.stringify({ id, directory: "/projects/after-move" }));
  assert.equal(sessionProjectDir({ agent: "opencode", sessionId: id, home }), "/projects/after-move", "no stale cache: the current directory wins");
});

test("a pi member in shared isolation is refused because pi has no worktree flag and no write gate is enforced", async () => {
  const { setupProblems } = await import("../_setup-validation.js");
  const repository = join(home, "repo-pi-shared");
  const member = { name: "pi-shared", role: "backend", host: "pi", runtime: "local", isolation: "shared" };

  assert.throws(
    () => createTeam({ repository, id: "t-pi-shared", lead, members: [member] }),
    (error) => /pi has no worktree flag/u.test(error.message) && /no write gate is enforced/u.test(error.message),
    "create refuses a shared pi member and names both facts",
  );

  const problems = setupProblems({ repository, teamId: "t-pi-shared", lead, roles: { backend: ["src/"] }, members: [member] }).join(" ");

  assert.match(problems, /pi has no worktree flag/u, "setup validation refuses the same row");
});

test("a pi member with worktree isolation is accepted and the binding carries the worktree path", async () => {
  const { setupProblems } = await import("../_setup-validation.js");
  const repository = join(home, "repo-pi-tree");
  const member = { name: "pi-tree", role: "backend", host: "pi", runtime: "local", isolation: "worktree", worktree: "w-pi" };

  mkdirSync(join(repository, "w-pi"), { recursive: true });

  assert.equal(setupProblems({ repository, teamId: "t-pi-tree", lead, roles: { backend: ["src/"] }, members: [member] }).length, 0, "a worktree pi member passes setup validation");

  createTeam({ repository, id: "t-pi-tree", lead, members: [member] });

  const bound = bindMember({ repository, teamId: "t-pi-tree", name: "pi-tree", host: "pi", runtime: "local", sessionId: "sess-pi-tree", worktree: join(repository, "w-pi") });

  assert.equal(bound.ok, true);
  assert.equal(bound.record.members[0].worktree, join(repository, "w-pi"), "the binding keeps the worktree path");
});

test("the pi adapter reports the worktree process directory of the bound member, not the main tree", async () => {
  const { createPiAdapter } = await import("../../agents/peers/_pi.js");
  const main = join(home, "repo-main");
  const worktree = join(home, "repo-main-w-pi");
  const peers = join(home, ".pi", "agent", "intercom", "peers");

  mkdirSync(peers, { recursive: true });
  writeFileSync(
    join(peers, "sess-pi-worktree.json"),
    JSON.stringify({ protocol: 1, id: "sess-pi-worktree", sessionId: "sess-pi-worktree", name: "pi-worker", cwd: worktree, pid: process.pid, busy: false, updatedAt: Date.now() }),
    "utf8",
  );

  const adapter = createPiAdapter({ home });
  const found = adapter.discover({ name: "pi-worker", projectDir: worktree });
  const fromMain = adapter.discover({ name: "pi-worker", projectDir: main });

  assert.equal(found.status, "found");
  assert.equal(found.session.projectDir, worktree, "the record cwd is the worktree the process runs in");
  assert.equal(fromMain.status, "none", "the main tree does not claim the worktree member");
});
