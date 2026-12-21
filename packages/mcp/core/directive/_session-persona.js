/**
 * @module core/directive/session-persona
 *
 * The persona a session runs as, for the whole session.
 *
 * `/rule-persona <role>` sets it and stops. The two directives the harness
 * already injects (SessionStart once, UserPromptSubmit on every turn) carry the
 * role from then on, so the persona survives a compacted context and a long
 * session - which a line typed once in the chat does not.
 *
 * WS3 of the intercom adapters plan asked one question first: can the server
 * process compute a session key by itself? The answer measured on 2026-12-07 is
 * no. pi injects `PI_SESSION_ID` into shell-tool commands only
 * (`docs/environment-variables.md`), and the MCP server is spawned once, at
 * session start, from the host's own environment. Walking the process tree is
 * excluded (WS3-T2): a hook can run under a shell, and the walk differs per
 * platform.
 *
 * So the key travels in the payload or the argument. A hook payload carries it
 * for Claude, Codex and Copilot (`session_id` or `sessionId`), the pi extension
 * injects it into persona switches, and the tool accepts it as `sessionId`. A
 * caller without a session id gets no persona record: the record is always per
 * session, never per project.
 *
 * @see module:core/directive - where the line lands
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { projectKey } from "rule-mcp-shared";

import { getRuntimePaths } from "../../cli/paths/index.js";
import { sessionFolder } from "../session/_identity.js";

/** The value that means "no persona". */
export const PERSONA_NONE = "none";

/** The longest session id kept in a file name, after sanitization. */
const MAX_SESSION_KEY = 48;

/**
 * A session id reduced to what a file name accepts, or "" when nothing is left.
 *
 * @param {string} [sessionId]
 * @returns {string}
 */
function cleanSessionId(sessionId) {
  return typeof sessionId === "string"
    ? sessionId
        .trim()
        .toLowerCase()
        .replaceAll(/[^a-z0-9-]/gu, "")
        .slice(0, MAX_SESSION_KEY)
    : "";
}

/** Where one session's persona is recorded, or null when no session id was given. */
function personaFile(cwd, sessionId) {
  const session = cleanSessionId(sessionId);

  return session === "" ? null : join(getRuntimePaths().stateDir, "persona", `${projectKey(sessionFolder(cwd))}-s-${session}.json`);
}

/** The selected persona and operating mode, or null when the session has none. */
export function readSessionPersonaRecord(cwd, sessionId) {
  const file = personaFile(cwd, sessionId);

  if (file === null) {
    return null;
  }

  try {
    const record = JSON.parse(readFileSync(file, "utf8"));
    const role = typeof record?.role === "string" ? record.role.trim() : "";

    return role && role !== PERSONA_NONE ? { ...record, role, mode: record.mode === "sidecar" ? "sidecar" : "persona" } : null;
  } catch {
    return null;
  }
}

/**
 * The role this session runs as, or "" when none was set.
 *
 * A persona belongs to one session id and never to the project. A caller with
 * no session id reads no persona, so two chats in one folder cannot share one.
 *
 * @param {string} [cwd]
 * @param {string} [sessionId]
 * @returns {string}
 */
export function readSessionPersona(cwd, sessionId) {
  return readSessionPersonaRecord(cwd, sessionId)?.role ?? "";
}

/**
 * Set the persona, or clear it with {@link PERSONA_NONE}. A record that cannot
 * be written costs a persona, never a crash. Without a session id nothing is
 * written and the answer names key "none".
 *
 * @param {string} role
 * @param {string} [cwd]
 * @param {string} [sessionId]
 * @param {{ mode?: "persona"|"sidecar" }} [options]
 * @returns {{ persona: string, key: "session"|"none" }}
 */
export function setSessionPersona(role, cwd, sessionId, { mode = "persona" } = {}) {
  const file = personaFile(cwd, sessionId);
  const value = (role ?? "").trim();
  const clearing = !value || value === PERSONA_NONE;

  if (file === null) {
    return { persona: "", key: "none" };
  }

  if (clearing) {
    rmSync(file, { force: true });
  } else {
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, JSON.stringify({ role: value, mode, key: "session", at: Date.now() }), "utf8");
  }

  return { persona: clearing ? "" : value, key: "session" };
}

/**
 * The line the SessionStart directive carries.
 *
 * @param {string} role
 * @returns {string}
 */
export function personaDirectiveLine(role) {
  return `- Persona: user-selected **${role}**. Audit, review and plan in that voice, and say which persona you used. \`/rule-persona <role>\` replaces this saved role; \`/rule-persona none\` clears it. Honor either command.`;
}

/**
 * The line the per-prompt re-anchor carries.
 *
 * @param {string} role
 * @returns {string}
 */
export function personaAnchorLine(role) {
  return `persona ${role}.`;
}
