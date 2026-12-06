/**
 * @module core/agents/peer
 *
 * The other chat, found by the name the person gave it.
 *
 * `/rule-sidecar` orchestrates a peer session, and everything it does depends on
 * three answers: which file is that session, what did it just finish, and is it
 * working now. A pi session is one JSONL under
 * `~/.pi/agent/sessions/<project slug>/`, its name is the last `session_info`
 * entry in that file (a rename appends one more), and its turns are the `message`
 * rows.
 *
 * The reader is deliberately narrow: it reports what the transcript can prove
 * and says nothing about the rest. A chat that is waiting for a person and a
 * chat that is running a command look identical in a file, and a sidecar that
 * guesses idleness is the failure the first real run paid for.
 *
 * @see module:core/agents/intercom - the channel the message travels on
 */

import { readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { readSession } from "./_peer-session.js";
import { rows } from "./_peer-rows.js";

/** Where pi keeps one directory per project, and one file per session. */
export const PI_SESSIONS = join(".pi", "agent", "sessions");

/** Every session file under a sessions root, newest first, or nothing. */
function sessionFiles(root) {
  const files = [];

  let projects;

  try {
    projects = readdirSync(root, { withFileTypes: true });
  } catch {
    return files;
  }

  for (const slug of projects) {
    if (!slug.isDirectory()) {
      continue;
    }

    const dir = join(root, slug.name);

    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".jsonl")) {
        continue;
      }

      const file = join(dir, entry.name);

      files.push({ file, modified: statSync(file).mtimeMs });
    }
  }

  return files.sort((a, b) => b.modified - a.modified);
}

/**
 * The session the person named, newest first, or nothing when no file carries it.
 *
 * Names are compared trimmed and case-insensitively: a person types a chat name
 * into a prompt, and a case difference is not a different chat.
 *
 * @param {string} name
 * @param {{ home?: string, root?: string }} [options]
 * @returns {{ file: string, name: string, prompts: string[], lastRole: string, lastText: string, updatedAt: string }|null}
 */
export function findPeer(name, { home = homedir(), root = PI_SESSIONS } = {}) {
  const wanted = (name ?? "").trim().toLowerCase();

  if (wanted === "") {
    return null;
  }

  const dir = join(home, root);

  for (const { file } of sessionFiles(dir)) {
    const session = readSession(file);

    if (session && session.name.toLowerCase() === wanted) {
      return session;
    }
  }

  return null;
}

/**
 * What the transcript can prove about the peer's state.
 *
 * One thing is provable: a tool call that has not been answered. The last entry
 * is an assistant turn carrying a call, and no `toolResult` row follows it, so
 * the peer is inside a tool and anything the sidecar sends waits.
 *
 * Everything else is `unknown`, and that is not a cop-out: a chat waiting for a
 * person and a chat that finished a turn look identical in this file, and the
 * first real sidecar run coordinated two chats that both thought the other was
 * idle. `unknown` is what makes the sidecar ask instead of assume.
 *
 * @param {{ file: string, lastRole: string }|null} session
 * @returns {"working"|"unknown"}
 */
export function peerState(session) {
  if (!session) {
    return "unknown";
  }

  const entries = rows(session.file);
  let pendingCall = false;

  for (const entry of entries) {
    const message = entry?.message;

    if (entry?.type !== "message" || !message) {
      continue;
    }

    if (message.role === "toolResult") {
      pendingCall = false;

      continue;
    }

    if (message.role !== "assistant") {
      continue;
    }

    const calls = Array.isArray(message.content) ? message.content.filter((part) => part && (part.type === "toolCall" || part.type === "tool_use")) : [];

    pendingCall = calls.length > 0;
  }

  return pendingCall ? "working" : "unknown";
}

export { readSession } from "./_peer-session.js";
