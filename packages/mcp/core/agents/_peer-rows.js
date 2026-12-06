/**
 * @module core/agents/peer-rows
 *
 * The two shapes a pi session file has: one JSON row per line, and one message
 * whose text may be a string or a list of parts. It survives a row that is not
 * JSON, because a session being written while it is read is the normal case.
 */

import { readFileSync } from "node:fs";

/** The rows of one session, or nothing when it cannot be read. */
export function rows(file) {
  try {
    return readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .flatMap((line) => {
        try {
          return [JSON.parse(line)];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}

/** The text of one message row, whichever shape it arrived in. */
export function textOf(row) {
  const content = row?.content;

  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .filter((part) => part && part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n");
}
