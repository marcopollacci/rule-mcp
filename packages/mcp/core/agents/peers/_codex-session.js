/**
 * @module core/agents/peers/codex-session
 *
 * Reading one Codex rollout. The shapes below were cut from a transcript written
 * by `codex-cli 0.174.0` on 2026-12-07:
 *
 * - `session_meta` carries `id`, `cwd`, `originator` (`codex_exec` for a
 *   non-interactive worker), `cli_version` and `runtime_workspace_roots`;
 * - a tool call is a `response_item` whose payload type ends in `_tool_call`
 *   (or is `local_shell_call`) with a `call_id`;
 * - its result is the matching `_tool_call_output` row with the same `call_id`;
 * - a message is a `response_item` of type `message` with a `role`.
 *
 * A rollout carries no session title, so a peer is addressed by its UUID. That is
 * the fact WS9-T3 needs: a name is not an address here, and the adapter refuses
 * to guess one.
 */

import { basename } from "node:path";

import { rows, textOf } from "../_peer-rows.js";

/** Whether a payload opens a tool call. */
const opensCall = (payload) => typeof payload?.type === "string" && (payload.type.endsWith("_tool_call") || payload.type === "local_shell_call");

/** Whether a payload closes one. */
const closesCall = (payload) => typeof payload?.type === "string" && payload.type.endsWith("_tool_call_output");

/** The prompt the session was last given, and the answer after it. */
export function lastTurnOf(entries) {
  const prompts = entries
    .map((entry, index) => [entry, index])
    .filter(([entry]) => entry?.payload?.type === "message" && entry.payload.role === "user" && textOf(entry.payload).trim() !== "");
  const last = prompts.at(-1);

  if (!last) {
    return null;
  }

  const answer = entries.slice(last[1] + 1).find((entry) => entry?.payload?.type === "message" && entry.payload.role === "assistant" && textOf(entry.payload).trim() !== "");

  return { prompt: textOf(last[0].payload).trim(), answer: answer === undefined ? null : textOf(answer.payload).trim() };
}

/**
 * One rollout file, read into the fields the adapter answers with.
 *
 * @param {string} file
 * @returns {{ file: string, sessionId: string, projectDir: string, worker: boolean, cliVersion: string, open: Set<string>, lastTurn: object|null }|null}
 */
export function readCodexSession(file) {
  const entries = rows(file);
  const meta = entries.find((entry) => entry?.type === "session_meta")?.payload;

  if (!meta || typeof meta.id !== "string") {
    return null;
  }

  const open = new Set();

  for (const entry of entries) {
    const payload = entry?.payload;

    if (opensCall(payload) && typeof payload.call_id === "string") {
      open.add(payload.call_id);
    }

    if (closesCall(payload) && typeof payload.call_id === "string") {
      open.delete(payload.call_id);
    }
  }

  return {
    file,
    sessionId: meta.id,
    projectDir: typeof meta.cwd === "string" ? meta.cwd : "",
    worker: meta.originator === "codex_exec",
    cliVersion: typeof meta.cli_version === "string" ? meta.cli_version : "",
    open,
    lastTurn: lastTurnOf(entries),
  };
}

/** The file a UUID names, from a session map, or null. */
export function fileOfSession(sessions, sessionId) {
  return sessions.find((session) => basename(session.path, ".jsonl").endsWith(sessionId))?.path ?? null;
}
