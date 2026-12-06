/**
 * @module core/agents/peer-session
 *
 * One pi session file, read into the four things the sidecar asks about: the
 * name the person gave it (the last `session_info` row wins, because a rename
 * appends one more), the prompts it received, and what its last turn was.
 */

import { rows, textOf } from "./_peer-rows.js";

/**
 * What one session file says: its name, its turns, and what it last did.
 *
 * @param {string} file
 * @returns {{ file: string, name: string, prompts: string[], lastRole: string, lastText: string, updatedAt: string }|null}
 */
export function readSession(file) {
  const entries = rows(file);

  if (entries.length === 0) {
    return null;
  }

  let name = "";
  let updatedAt = "";
  const prompts = [];
  let lastRole = "";
  let lastText = "";

  for (const entry of entries) {
    if (entry?.type === "session_info" && typeof entry.name === "string" && entry.name.trim() !== "") {
      name = entry.name.trim();
    }

    if (typeof entry?.timestamp === "string") {
      updatedAt = entry.timestamp;
    }

    const message = entry?.message;

    if (entry?.type !== "message" || !message || typeof message.role !== "string") {
      continue;
    }

    if (message.role === "user") {
      const text = textOf(message).trim();

      if (text !== "") {
        prompts.push(text);
      }
    }

    if (message.role === "assistant") {
      lastRole = "assistant";
      lastText = textOf(message).trim();
    } else {
      lastRole = message.role;
    }
  }

  return { file, name, prompts, lastRole, lastText, updatedAt };
}
