/**
 * @module core/session/repository-root
 *
 * The directory a hook's state belongs to. A hook `cwd` follows the session: after
 * a `cd` it is the new directory, and in a linked worktree it is that worktree. A
 * key built from it splits one session from its team, so keys use the repository.
 *
 * Both answers read the `.git` entry from disk and never start git: a hook runs on
 * every write and every prompt.
 */

import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

/**
 * The nearest directory at or above `dir` that holds a `.git` entry, or null.
 *
 * @param {string} dir
 * @returns {string|null}
 */
export function checkoutRoot(dir) {
  let current = resolve(dir);

  for (;;) {
    if (existsSync(join(current, ".git"))) {
      return current;
    }

    const parent = dirname(current);

    if (parent === current) {
      return null;
    }

    current = parent;
  }
}

/**
 * The repository a directory belongs to, as a real path: a linked worktree maps to
 * the main checkout that owns it, and a directory outside git maps to itself.
 *
 * @param {string} dir
 * @returns {string}
 */
export function repositoryRoot(dir) {
  const checkout = checkoutRoot(dir);

  return realOrResolved(checkout === null ? dir : (mainCheckout(checkout) ?? checkout));
}

/** The main checkout a linked worktree's `.git` file points to, or null. */
function mainCheckout(checkout) {
  try {
    const dotGit = join(checkout, ".git");

    if (statSync(dotGit).isDirectory()) {
      return null;
    }

    // A linked worktree's `.git` is a file naming its private git dir, and that
    // dir's `commondir` names the shared one. A submodule has no `commondir`.
    const gitdir = /^gitdir:\s*(.+)$/mu.exec(readFileSync(dotGit, "utf8"))?.[1]?.trim();
    const commondirFile = gitdir === undefined ? "" : join(resolve(checkout, gitdir), "commondir");

    if (commondirFile === "" || !existsSync(commondirFile)) {
      return null;
    }

    const common = resolve(dirname(commondirFile), readFileSync(commondirFile, "utf8").trim());

    return basename(common) === ".git" ? dirname(common) : common;
  } catch {
    return null;
  }
}

/** Git writes real paths, so a key compares real paths; a missing one stays resolved. */
function realOrResolved(path) {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}
