/**
 * @module core/session/identity
 *
 * The two facts a hook payload carries about who is speaking: the session the
 * host named, and the project the hook runs in.
 *
 * The server process cannot compute either one by itself (WS3 of the intercom
 * adapters plan), so every reader takes them from the payload, and both spellings
 * are accepted: Claude and Codex send `session_id`, Copilot sends `sessionId`.
 */

import { realpathSync } from "node:fs";
import { resolve } from "node:path";

/** The exact session folder, resolving aliases without merging linked worktrees. */
export function sessionFolder(cwd = process.cwd()) {
  try {
    return realpathSync(cwd);
  } catch {
    return resolve(cwd);
  }
}

/**
 * The session id a payload carries, or undefined when it names none.
 *
 * @param {object} [payload]
 * @returns {string|undefined}
 */
export function sessionIdOf(payload) {
  const value = payload?.session_id ?? payload?.sessionId;

  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

/**
 * The project directory a payload carries, or undefined when it names none.
 *
 * @param {object} [payload]
 * @returns {string|undefined}
 */
export function projectDirOf(payload) {
  const value = payload?.cwd;

  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}
