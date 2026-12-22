/**
 * @module scripts/__tests__/hooks/_fixture
 *
 * A repository with the tracked hooks installed and a stub `tokensave` on PATH,
 * so a hook test measures the hook's decisions instead of the index.
 */

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The `tokensave` that records the HEAD it was asked to index. */
export const STUB = `#!/bin/sh
printf '%s\\n' "$(git rev-parse HEAD 2>/dev/null)" >> "$SYNC_LOG"
exit "\${SYNC_EXIT:-0}"
`;

/** The tracked hooks, by name. */
export const HOOKS = ["post-commit", "post-merge", "post-rewrite"].map((name) => ({
  name,
  path: fileURLToPath(new URL(`../../../.githooks/${name}`, import.meta.url)),
}));

/**
 * A repository with the tracked hook installed and a stub binary on PATH.
 *
 * `graph: false` removes `.tokensave/`, and `binary: false` leaves the stub off
 * PATH, so both skip paths are measured against a real commit.
 */
export function repository(t, { graph = true, binary = true, hook = "post-commit" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-sync-hook-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  const log = join(dir, "sync.log");
  const bin = join(dir, "bin");

  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.org");
  // A machine can sign every commit, and the narrowed PATH has no gpg.
  git("config", "commit.gpgsign", "false");
  // A machine can set a global hooks path, and git then ignores .git/hooks.
  git("config", "core.hooksPath", join(dir, ".git", "hooks"));

  // The seed commit is made before the hook exists, so every sync this fixture
  // records belongs to the subject under test.
  writeFileSync(join(dir, "work.txt"), "seed\n");
  git("add", "work.txt");
  git("commit", "-q", "-m", "chore(seed): start");

  if (graph) {
    mkdirSync(join(dir, ".tokensave"), { recursive: true });
    writeFileSync(join(dir, ".tokensave", "tokensave.db"), "");
  }

  if (binary) {
    mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "tokensave"), STUB);
    chmodSync(join(bin, "tokensave"), 0o755);
  }

  mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
  writeFileSync(join(dir, ".git", "hooks", hook), readFileSync(HOOKS.find((entry) => entry.name === hook).path));
  chmodSync(join(dir, ".git", "hooks", hook), 0o755);

  const env = {
    ...process.env,
    PATH: binary ? `${bin}:${process.env.PATH}` : "/usr/bin:/bin",
    SYNC_LOG: log,
  };

  return {
    dir,
    git,
    env,
    head: () => git("rev-parse", "HEAD"),
    /** Every HEAD the stub was asked to index. */
    synced: () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : []),
  };
}

/** Commit one file with this subject, under the repository's environment. */
export function commit(repo, subject, extraEnv = {}) {
  writeFileSync(join(repo.dir, "work.txt"), subject);
  repo.git("add", "work.txt");
  execFileSync("git", ["commit", "-q", "-m", subject], { cwd: repo.dir, env: { ...repo.env, ...extraEnv } });
}

/** Run one installed hook the way git would, after the tree already moved. */
export function runHook(repo, name) {
  execFileSync(join(repo.dir, ".git", "hooks", name), [repo.head()], { cwd: repo.dir, env: repo.env });
}
