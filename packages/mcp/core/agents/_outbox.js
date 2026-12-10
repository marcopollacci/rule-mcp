/**
 * @module core/agents/outbox
 *
 * The fallback a harness with no documented channel coordinates through: one
 * append-only file in the project, one line per message (WS5 of the intercom
 * sidecar plan).
 *
 * Two properties are the whole point. A message is one line, because the reader
 * tails the file and has to tell one message from the next. And an append is one
 * `O_APPEND` write, so two sessions writing at once can reorder their lines but
 * cannot split one in half.
 *
 * @see module:core/agents/_intercom-hosts - the table that names the file
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { OUTBOX } from "./_intercom-hosts.js";

/** Where the fallback file lives inside one project. */
export function outboxPath({ root = process.cwd(), file = OUTBOX } = {}) {
  return join(root, file);
}

/** Fold any text into the single line a message occupies. */
const oneLine = (text) =>
  String(text ?? "")
    .replaceAll(/\s+/gu, " ")
    .trim();

/** An ISO timestamp, so two messages read a minute apart sort apart. */
const stamp = (at) => new Date(at).toISOString();

/**
 * Append one message, and return the line that was written.
 *
 * @param {{ root?: string, file?: string, from?: string, to?: string, at?: number|Date, text?: string }} [options]
 * @returns {string}
 */
export function appendMessage({ root = process.cwd(), file = OUTBOX, from = "unknown", to = "peer", at = Date.now(), text = "" } = {}) {
  const path = outboxPath({ root, file });
  const line = `- ${stamp(at)} ${oneLine(from)} -> ${oneLine(to)}: ${oneLine(text)}`;

  mkdirSync(dirname(path), { recursive: true });
  // One append per line is one write on an O_APPEND descriptor: concurrent
  // writers reorder messages, they never interleave one line with another.
  appendFileSync(path, `${line}\n`, "utf8");

  return line;
}

/**
 * The last `count` messages, oldest first.
 *
 * @param {{ root?: string, file?: string, count?: number }} [options]
 * @returns {string[]}
 */
export function tailMessages({ root = process.cwd(), file = OUTBOX, count = 10 } = {}) {
  const path = outboxPath({ root, file });

  if (count <= 0 || !existsSync(path)) {
    return [];
  }

  const lines = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "");

  return lines.slice(-count);
}
