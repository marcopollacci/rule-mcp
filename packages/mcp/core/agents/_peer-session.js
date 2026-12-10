/**
 * @module core/agents/peer-session
 *
 * One pi session file, read into the four things the sidecar asks about: the
 * name the person gave it (the last `session_info` row wins, because a rename
 * appends one more), the prompts it received, and what its last turn was.
 *
 * The reading lives in the pi adapter (WS2 of the intercom adapters plan); this
 * module keeps the export the older callers import.
 */

import { readSessionAt } from "./peers/_pi-session.js";

/**
 * What one session file says: its name, its turns, and what it last did.
 *
 * @param {string} file
 * @returns {{ file: string, name: string, prompts: string[], lastRole: string, lastText: string, updatedAt: string }|null}
 */
export function readSession(file) {
  return readSessionAt(file);
}
