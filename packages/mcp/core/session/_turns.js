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
 * WS4-T1 is an owner action: the agent must not open two live Claude sessions.
 * Until that spike measures whether an inbound message fires `UserPromptSubmit`,
 * both a `working` record and a `Stop` record are bounded by
 * {@link STALE_AFTER_MS}. A stale record reads `unknown`, never `idle`, because
 * a message can start a turn without a tracked prompt event (ADR 279).
 *
 * A session killed without `SessionEnd` keeps its last state, which is why the
 * record stores `updatedAt` and why a reader reports the age.
 */

import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { PERSONA_NONE, setSessionPersona } from "../directive/_session-persona.js";
import { headCommit, firstLineOf } from "./_turn-probes.js";
import { projectDirOf, sessionIdOf } from "./_identity.js";
import { readTurn, turnFile } from "./_turn-files.js";

export { readTurn, turnFile } from "./_turn-files.js";

/** The states a turn record can hold. */
export const TURN_STATES = /** @type {const} */ (["working", "idle", "ended", "waiting"]);

/** How long a `working` record stays a proof, in milliseconds. */
export const STALE_AFTER_MS = 30 * 60 * 1000;

/**
 * The state one record proves, and how old the proof is.
 *
 * @param {object|null} record
 * @param {number} [now]
 * @returns {{ state: "working"|"idle"|"ended"|"waiting"|"unknown", age: number }}
 */
export function turnState(record, now = Date.now()) {
  if (!record || typeof record.state !== "string") {
    return { state: "unknown", age: 0 };
  }

  const age = Math.max(0, now - Number(record.updatedAt ?? 0));

  if ((record.state === "working" || record.state === "idle") && age > STALE_AFTER_MS) {
    return { state: "unknown", age };
  }

  return { state: record.state, age };
}

/**
 * Apply one host event to the ledger and return the record written.
 *
 * @param {"session-start"|"prompt-submit"|"permission-request"|"stop"|"session-end"} event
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

  // WS12-T2: a host whose pull runs inside an extension names the event that
  // proved the read (pi's `input`), instead of reading as a shell hook.
  if (typeof payload.via === "string" && payload.via.trim() !== "") {
    record.via = payload.via.trim();
  }

  if (event === "session-start") {
    record.state = "idle";
    record.startedAt = now;
  }

  if (event === "prompt-submit") {
    record.state = "working";
    record.promptId = typeof payload.prompt_id === "string" ? payload.prompt_id : (payload.promptId ?? null);
  }

  if (event === "permission-request") {
    record.state = "waiting";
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
