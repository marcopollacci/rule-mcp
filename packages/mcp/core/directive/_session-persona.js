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
 * for Claude, Codex and Copilot (`session_id` or `sessionId`), and the tool
 * accepts it as `sessionId`. A caller that supplies it gets a session record; a
 * caller that does not gets the project record, and the answer says which one
 * was written.
 *
 * @see module:core/directive - where the line lands
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { projectKey } from "rule-mcp-shared";

import { getRuntimePaths } from "../../cli/paths/index.js";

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

/** Where a persona is recorded: the session when known, the project otherwise. */
function personaFile(cwd, sessionId) {
  const project = projectKey(cwd);
  const session = cleanSessionId(sessionId);

  return join(getRuntimePaths().stateDir, "persona", `${session === "" ? project : `${project}-s-${session}`}.json`);
}

/** The role one record holds, or "" when it holds none. */
function roleAt(file) {
  try {
    const record = JSON.parse(readFileSync(file, "utf8"));
    const role = typeof record?.role === "string" ? record.role.trim() : "";

    return role === PERSONA_NONE ? "" : role;
  } catch {
    return "";
  }
}

/**
 * The role this session runs as, or "" when none was set.
 *
 * A session record wins. A caller with no session id reads the project record,
 * and a session with no record of its own falls back to the project, so a
 * persona set from a tool still reaches the directives.
 *
 * @param {string} [cwd]
 * @param {string} [sessionId]
 * @returns {string}
 */
export function readSessionPersona(cwd, sessionId) {
  if (cleanSessionId(sessionId) !== "") {
    const session = roleAt(personaFile(cwd, sessionId));

    if (session !== "") {
      return session;
    }
  }

  return roleAt(personaFile(cwd));
}

/**
 * Set the persona, or clear it with {@link PERSONA_NONE}. A record that cannot
 * be written costs a persona, never a crash.
 *
 * @param {string} role
 * @param {string} [cwd]
 * @param {string} [sessionId]
 * @returns {{ persona: string, key: "session"|"project" }}
 */
export function setSessionPersona(role, cwd, sessionId) {
  const key = cleanSessionId(sessionId) === "" ? "project" : "session";
  const file = personaFile(cwd, sessionId);
  const value = (role ?? "").trim();
  const clearing = !value || value === PERSONA_NONE;

  if (clearing) {
    rmSync(file, { force: true });
  } else {
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, JSON.stringify({ role: value, key, at: Date.now() }), "utf8");
  }

  return { persona: clearing ? "" : value, key };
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
