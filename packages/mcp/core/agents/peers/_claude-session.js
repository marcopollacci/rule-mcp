/**
 * @module core/agents/peers/claude-session
 *
 * Reading one Claude Code transcript: the name a person gave the session, the
 * call ids still open, and the answer that belongs to the last prompt.
 *
 * The three shapes were cut from a real transcript written by Claude Code
 * 2.1.275 and redacted to their structure:
 *
 * - `{"type":"custom-title","customTitle":"..."}` and
 *   `{"type":"agent-name","agentName":"..."}` name a session; the last row wins.
 * - an assistant row carries `message.content[].type === "tool_use"` with an `id`.
 * - the result arrives in a `user` row as `message.content[].type ===
 *   "tool_result"` with `tool_use_id`, which is how one call is closed.
 */

import { basename } from "node:path";

import { rows, textOf } from "../_peer-rows.js";

/** The name the last naming row gives the session, or "". */
export function nameOf(entries) {
  let name = "";

  for (const entry of entries) {
    if (entry?.type === "agent-name" && typeof entry.agentName === "string" && entry.agentName.trim() !== "") {
      name = entry.agentName.trim();
    }

    if (entry?.type === "custom-title" && typeof entry.customTitle === "string" && entry.customTitle.trim() !== "") {
      name = entry.customTitle.trim();
    }
  }

  return name;
}

/** Call ids opened by a tool_use and never closed by a tool_result. */
export function openCalls(entries) {
  const open = new Set();

  for (const entry of entries) {
    const content = entry?.message?.content;

    if (!Array.isArray(content)) {
      continue;
    }

    for (const part of content) {
      if (part?.type === "tool_use" && typeof part.id === "string") {
        open.add(part.id);
      }

      if (part?.type === "tool_result" && typeof part.tool_use_id === "string") {
        open.delete(part.tool_use_id);
      }
    }
  }

  return open;
}

/** The last prompt, and the answer that follows it. */
export function lastTurnOf(entries) {
  const lastPromptAt = entries.findLastIndex((entry) => entry?.type === "user" && entry.message?.role === "user" && textOf(entry.message).trim() !== "");

  if (lastPromptAt === -1) {
    return null;
  }

  const prompt = textOf(entries[lastPromptAt].message ?? {}).trim();
  const answer = entries.slice(lastPromptAt + 1).find((entry) => entry?.type === "assistant" && textOf(entry.message ?? {}).trim() !== "");
  const text = answer === undefined ? "" : textOf(answer.message ?? {}).trim();

  return { prompt, answer: text === "" ? null : text };
}

/**
 * One transcript file, read into the fields the adapter answers with.
 *
 * @param {string} file
 * @param {string} projectDir
 * @returns {{ file: string, sessionId: string, projectDir: string, name: string, open: Set<string>, lastTurn: object|null }|null}
 */
export function readClaudeSession(file, projectDir) {
  const entries = rows(file);

  if (entries.length === 0) {
    return null;
  }

  return {
    file,
    sessionId: basename(file, ".jsonl"),
    projectDir,
    name: nameOf(entries),
    open: openCalls(entries),
    lastTurn: lastTurnOf(entries),
  };
}
