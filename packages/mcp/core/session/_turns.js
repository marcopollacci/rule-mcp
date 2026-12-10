/**
 * @module core/session/turns
 *
 * The turn ledger: one small record per session that says whether that session
 * is inside a turn, and what proves it (WS4 of the intercom adapters plan).
 *
 * The transcript proves only that a tool call is open. A host event proves the
 * two states a transcript cannot: `UserPromptSubmit` starts a turn and `Stop`
 * ends one. The record is a file because the hook process and the server
 * process share a machine, not a memory.
 *
 * WS4-T1 is still open: no live session was run in this pass, so which events
 * fire when a cross-session message or an idle notice starts a turn is not yet
 * measured. Until it is, the rule is the conservative one: a `working` record
 * with no event for {@link STALE_AFTER_MS} reads `unknown`, never `idle`,
 * because nothing proved the turn ended.
 *
 * A session killed without `SessionEnd` keeps its last state, which is why the
 * record stores `updatedAt` and why a reader reports the age.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { projectKey } from "rule-mcp-shared";

import { getRuntimePaths } from "../../cli/paths/index.js";
import { PERSONA_NONE, setSessionPersona } from "../directive/_session-persona.js";
import { headCommit, firstLineOf } from "./_turn-probes.js";
import { projectDirOf, sessionIdOf } from "./_identity.js";

/** The states a turn record can hold. */
export const TURN_STATES = /** @type {const} */ (["working", "idle", "ended"]);

/** How long a `working` record stays a proof, in milliseconds. */
export const STALE_AFTER_MS = 30 * 60 * 1000;

/** A session id reduced to what a file name accepts. */
function cleanId(sessionId) {
  return String(sessionId ?? "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]/gu, "")
    .slice(0, 64);
}

/**
 * Where one session's turn record lives.
 *
 * @param {string} [projectDir]
 * @param {string} [sessionId]
 * @returns {string}
 */
export function turnFile(projectDir, sessionId) {
  return join(getRuntimePaths().stateDir, "turns", projectKey(projectDir), `${cleanId(sessionId)}.json`);
}

/**
 * The state one record proves, and how old the proof is.
 *
 * @param {object|null} record
 * @param {number} [now]
 * @returns {{ state: "working"|"idle"|"ended"|"unknown", age: number }}
 */
export function turnState(record, now = Date.now()) {
  if (!record || typeof record.state !== "string") {
    return { state: "unknown", age: 0 };
  }

  const age = Math.max(0, now - Number(record.updatedAt ?? 0));

  if (record.state === "working" && age > STALE_AFTER_MS) {
    return { state: "unknown", age };
  }

  return { state: record.state, age };
}

/**
 * The latest turn record for one session, or null.
 *
 * @param {string} [projectDir]
 * @param {string} [sessionId]
 * @returns {object|null}
 */
export function readTurn(projectDir, sessionId) {
  try {
    return JSON.parse(readFileSync(turnFile(projectDir, sessionId), "utf8"));
  } catch {
    return null;
  }
}

/**
 * Apply one host event to the ledger and return the record written.
 *
 * @param {"session-start"|"prompt-submit"|"stop"|"session-end"} event
 * @param {object} [payload] the hook payload
 * @param {{ now?: number }} [options]
 * @returns {object|null} the record, or null when the payload names no session
 */
export function recordTurn(event, payload = {}, { now = Date.now() } = {}) {
  const sessionId = sessionIdOf(payload);
  const projectDir = projectDirOf(payload);

  if (sessionId === undefined || projectDir === undefined) {
    return null;
  }

  const file = turnFile(projectDir, sessionId);
  const previous = readTurn(projectDir, sessionId) ?? {};
  const record = {
    ...previous,
    sessionId,
    projectDir,
    source: event,
    updatedAt: now,
  };

  if (event === "session-start") {
    record.state = "idle";
    record.startedAt = now;
  }

  if (event === "prompt-submit") {
    record.state = "working";
    record.promptId = typeof payload.prompt_id === "string" ? payload.prompt_id : (payload.promptId ?? null);
  }

  if (event === "stop") {
    record.state = "idle";
    record.endedAt = now;
    record.lastAssistant = firstLineOf(payload.last_assistant_message ?? payload.lastAssistantMessage);
    record.commit = headCommit(projectDir);
  }

  if (event === "session-end") {
    record.state = "ended";
    record.endedAt = now;
    setSessionPersona(PERSONA_NONE, projectDir, sessionId);
  }

  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(record, null, 2), "utf8");
  renameSync(`${file}.tmp`, file);

  return record;
}
