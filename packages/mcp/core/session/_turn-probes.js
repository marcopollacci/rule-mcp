/**
 * @module core/session/turn-probes
 *
 * The two facts a `Stop` event adds to the ledger that the host does not send:
 * the commit the tree was on, and the first line of what the peer answered.
 */

import { execFileSync } from "node:child_process";

/**
 * The commit the tree is on, bounded the way the staged check bounds its own.
 *
 * @param {string} cwd
 * @returns {string|null}
 */
export function headCommit(cwd) {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd,
      encoding: "utf8",
      timeout: 5000,
      killSignal: "SIGKILL",
      maxBuffer: 1024 * 1024,
    }).trim();
  } catch {
    return null;
  }
}

/**
 * The first line of a message, capped, or null.
 *
 * @param {string} [text]
 * @returns {string|null}
 */
export function firstLineOf(text) {
  const value = typeof text === "string" ? text.trim().split("\n", 1)[0].trim() : "";

  return value === "" ? null : value.slice(0, 200);
}
