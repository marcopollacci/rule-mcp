/**
 * @module core/agents/peers/pi-state
 *
 * The two things a pi transcript proves: which call ids are still open, and
 * which answer belongs to the last prompt. Kept apart from the file reader so
 * the proof and the plumbing are reviewed on their own.
 */

import { textOf } from "../_peer-rows.js";

/**
 * The prompt the chat was last given, and the answer that follows it.
 *
 * @param {object[]} entries
 * @returns {{ prompt: string, answer: string|null }|null}
 */
export function lastTurnOf(entries) {
  const lastPromptAt = entries.findLastIndex((entry) => entry?.type === "message" && entry.message?.role === "user" && textOf(entry.message).trim() !== "");

  if (lastPromptAt === -1) {
    return null;
  }

  const prompt = textOf(entries[lastPromptAt].message ?? {}).trim();
  const answer = entries.slice(lastPromptAt + 1).find((entry) => entry?.type === "message" && entry.message?.role === "assistant" && textOf(entry.message).trim() !== "");
  const text = answer === undefined ? "" : textOf(answer.message ?? {}).trim();

  return { prompt, answer: text === "" ? null : text };
}

/**
 * The state a transcript proves: a call id with no result is work in progress.
 *
 * A call without an id, or a result without one, falls back to the older rule
 * of one pending flag, so a transcript written by an older host still answers.
 *
 * @param {object[]} entries
 * @returns {"working"|"unknown"}
 */
export function stateFromRows(entries) {
  const open = new Map();
  let anonymousOpen = false;

  for (const entry of entries) {
    const message = entry?.message;

    if (entry?.type !== "message" || !message) {
      continue;
    }

    if (message.role === "toolResult") {
      anonymousOpen = false;

      if (typeof message.toolCallId === "string") {
        open.delete(message.toolCallId);
      }

      continue;
    }

    if (message.role !== "assistant" || !Array.isArray(message.content)) {
      continue;
    }

    for (const part of message.content) {
      if (part?.type !== "toolCall" && part?.type !== "tool_use") {
        continue;
      }

      const id = part.id ?? part.tool_use_id;

      if (typeof id === "string") {
        open.set(id, true);
      } else {
        anonymousOpen = true;
      }
    }
  }

  return open.size > 0 || anonymousOpen ? "working" : "unknown";
}
