/**
 * @module core/agents/peers/pi-session
 *
 * Reading one pi session file: where the sessions live, which project a file
 * belongs to (the header `cwd`, not the directory slug), and what one file says
 * in a single pass.
 */

import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { rows, textOf } from "../_peer-rows.js";

/** Where pi keeps one directory per project, and one file per session. */
export const PI_SESSIONS = join(".pi", "agent", "sessions");

/** Every session file under a sessions root, newest first, or nothing. */
export function sessionFiles(root) {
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

/** The header row of one session, or null when the file has none. */
function headerOf(entries) {
  const header = entries.find((entry) => entry?.type === "session");

  if (!header || typeof header.id !== "string") {
    return null;
  }

  return { sessionId: header.id, projectDir: typeof header.cwd === "string" ? header.cwd : "" };
}

/**
 * One session file, read into the fields a caller asks about.
 *
 * @param {string} file
 * @returns {{ file: string, name: string, prompts: string[], lastRole: string, lastText: string, updatedAt: string, sessionId: string|null, projectDir: string|null }|null}
 */
export function readSessionAt(file) {
  const entries = rows(file);

  if (entries.length === 0) {
    return null;
  }

  const header = headerOf(entries);
  const session = { file, name: "", prompts: [], lastRole: "", lastText: "", updatedAt: "", ...header };

  for (const entry of entries) {
    if (entry?.type === "session_info" && typeof entry.name === "string" && entry.name.trim() !== "") {
      session.name = entry.name.trim();
    }

    if (typeof entry?.timestamp === "string") {
      session.updatedAt = entry.timestamp;
    }

    const message = entry?.message;

    if (entry?.type !== "message" || !message || typeof message.role !== "string") {
      continue;
    }

    if (message.role === "user") {
      const text = textOf(message).trim();

      if (text !== "") {
        session.prompts.push(text);
      }
    }

    if (message.role === "assistant") {
      session.lastRole = "assistant";
      session.lastText = textOf(message).trim();
    } else {
      session.lastRole = message.role;
    }
  }

  return session;
}

/**
 * One session by id, or by file, inside the requested project when given.
 *
 * @param {string} root
 * @param {{ sessionId?: string, file?: string, projectDir?: string }} query
 * @returns {object|null}
 */
export function sessionAt(root, { sessionId, file, projectDir }) {
  const candidates = file === undefined ? sessionFiles(root) : [{ file, modified: 0 }];

  for (const candidate of candidates) {
    const session = readSessionAt(candidate.file);

    if (!session) {
      continue;
    }

    if (sessionId !== undefined && session.sessionId !== sessionId) {
      continue;
    }

    if (projectDir !== undefined && session.projectDir !== projectDir) {
      continue;
    }

    return session;
  }

  return null;
}
