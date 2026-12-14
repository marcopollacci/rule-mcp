/**
 * @module test/guard/root-keys
 *
 * The hook `cwd` follows the session: after a `cd` it is the new directory, and in
 * a linked worktree it is that worktree. The team record, the perimeter and the
 * turn ledger must still find the session, so they key by the git repository and
 * not by the directory the hook ran in.
 */

import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-root-keys-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };

process.env.RULE_MCP_HOME = home;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { runGuard } = await import("../index.js");
const { assignStep } = await import("../../../tools/team/_assign.js");
const { bindMember, createTeam, item, readTeam, writeTeam } = await import("../../../core/team/index.js");
const { readTurn } = await import("../../../core/session/_turns.js");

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

/** Run git with a fixed identity and no system or global config. */
function git(cwd, ...args) {
  execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", ...args], {
    cwd,
    stdio: "ignore",
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: join(home, "no-gitconfig") },
  });
}

const repository = join(home, "repo");
const worktree = join(home, "repo-wt");

mkdirSync(repository, { recursive: true });
git(repository, "init", "-q");
git(repository, "commit", "-q", "--allow-empty", "-m", "init");
git(repository, "worktree", "add", "-q", worktree);
mkdirSync(join(repository, "packages", "api"), { recursive: true });
mkdirSync(join(worktree, "packages", "api"), { recursive: true });

/** Run one guard subcommand and parse its answer. */
async function run(kind, payload) {
  let out = "";

  await runGuard(kind, { payload, write: (text) => (out += text) });

  return JSON.parse(out);
}

/** A team with one shared member and one worktree member, each holding a step and an item. */
function team() {
  createTeam({
    repository,
    id: "t1",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [
      { name: "shared-a", role: "backend", host: "claude", runtime: "local", isolation: "shared" },
      { name: "tree-b", role: "backend", host: "claude", runtime: "local", isolation: "worktree" },
    ],
  });
  bindMember({ repository, teamId: "t1", name: "shared-a", host: "claude", runtime: "local", sessionId: "sess-shared" });
  bindMember({ repository, teamId: "t1", name: "tree-b", host: "claude", runtime: "local", sessionId: "sess-tree", worktree });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "shared-a", plan: "work.md", step: "WS1-T1", prefixes: ["packages/api/"] });
  assignStep({ repository, teamId: "t1", caller: "lead-1", member: "tree-b", plan: "work.md", step: "WS1-T2", prefixes: ["packages/api/"] });

  const record = readTeam(repository, "t1");
  const members = record.members.map((member) => (member.name === "tree-b" ? { ...member, items: [item({ id: "itm_1", kind: "assignment", text: "read WS1-T2" })] } : member));

  writeTeam(repository, { ...record, members });
}

test("the repository root is found from a subdirectory and from a linked worktree", async () => {
  const { checkoutRoot, repositoryRoot } = await import("../../../core/session/_repository-root.js");

  assert.equal(checkoutRoot(join(repository, "packages", "api")), repository);
  assert.equal(checkoutRoot(join(worktree, "packages", "api")), worktree, "the perimeter compares paths inside the checkout that wrote them");
  assert.equal(repositoryRoot(join(worktree, "packages", "api")), realpathSync(repository), "a linked worktree maps to the repository that owns it");
  assert.equal(repositoryRoot(join(repository, "packages")), realpathSync(repository));
  assert.equal(checkoutRoot(join(home, "no-git")), null, "a directory outside git has no checkout");
});

test("a member that ran cd into a subdirectory is still inside its perimeter", async () => {
  team();

  const cwd = join(repository, "packages", "api");
  const outside = await run("structure", { session_id: "sess-shared", cwd, tool_input: { file_path: join(repository, "README.md") } });
  const inside = await run("structure", { session_id: "sess-shared", cwd, tool_input: { file_path: join(repository, "packages", "api", "users.js") } });

  assert.equal(outside.hookSpecificOutput?.permissionDecision, "ask", "a cd must not open the perimeter");
  assert.notEqual(inside.hookSpecificOutput?.permissionDecision, "ask");
});

test("a member in a linked worktree gets its items, its continuation and its perimeter", async () => {
  const cwd = join(worktree, "packages", "api");
  const prompt = await run("prompt-submit", { session_id: "sess-tree", cwd, prompt: "continue" });
  const stop = await run("stop", { session_id: "sess-tree", cwd });
  const outside = await run("structure", { session_id: "sess-tree", cwd, tool_input: { file_path: join(worktree, "README.md") } });
  const inside = await run("structure", { session_id: "sess-tree", cwd, tool_input: { file_path: join(worktree, "packages", "api", "users.js") } });

  assert.match(prompt.hookSpecificOutput?.additionalContext ?? "", /itm_1 \(assignment\)/u);
  assert.equal(stop.decision, "block");
  assert.equal(outside.hookSpecificOutput?.permissionDecision, "ask");
  assert.notEqual(inside.hookSpecificOutput?.permissionDecision, "ask", "prefixes are relative to the worktree that wrote the file");
});

test("a turn recorded from a subdirectory or a worktree is read at the repository root", async () => {
  await run("prompt-submit", { session_id: "sess-sub", cwd: join(repository, "packages"), prompt: "go" });
  await run("prompt-submit", { session_id: "sess-wt", cwd: join(worktree, "packages"), prompt: "go" });

  assert.equal(readTurn(repository, "sess-sub")?.state, "working");
  assert.equal(readTurn(repository, "sess-wt")?.state, "working");
  assert.equal(readTurn(worktree, "sess-wt")?.state, "working", "the worktree path names the same repository");
});
