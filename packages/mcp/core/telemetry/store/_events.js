/** @module core/telemetry/store/events */

import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { ensureDirectory, eventsFile, restrictFile, TELEMETRY_FILE_MODE } from "./_paths.js";

/**
 * Append events as JSONL. Never throws.
 *
 * @param {object[]} events
 * @returns {boolean} whether they were written
 */
export function appendEvents(events) {
  if (!Array.isArray(events) || events.length === 0 || !ensureDirectory()) {
    return false;
  }

  try {
    // One append per event is one O_APPEND write of one line (WS2-T5): two
    // processes appending at once can reorder events, never split a line.
    const file = eventsFile();

    for (const event of events) {
      appendFileSync(file, `${JSON.stringify(event)}\n`, { mode: TELEMETRY_FILE_MODE });
    }

    restrictFile(file);

    return true;
  } catch {
    return false;
  }
}

/**
 * One parsed line. A malformed prefix is skipped up to the next `{` that
 * parses, so a partial write that the next append completed loses only its
 * bad prefix and keeps the record behind it (WS2-T5).
 *
 * @param {string} line
 * @returns {object|undefined}
 */
function parseLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    // fall through to the prefix skip
  }

  for (let at = line.indexOf("{", 1); at !== -1; at = line.indexOf("{", at + 1)) {
    try {
      return JSON.parse(line.slice(at));
    } catch {
      // try the next record start
    }
  }
}

/**
 * Read the raw log. A malformed line is skipped rather than fatal: a truncated
 * write from a killed process must not make the whole history unreadable.
 *
 * @returns {object[]}
 */
export function readEvents() {
  try {
    if (!existsSync(eventsFile())) {
      return [];
    }

    return readFileSync(eventsFile(), "utf8").split("\n").filter(Boolean).map(parseLine).filter(Boolean);
  } catch {
    return [];
  }
}

/** @returns {number} bytes currently used by the raw log */
export function stateSize() {
  try {
    return existsSync(eventsFile()) ? statSync(eventsFile()).size : 0;
  } catch {
    return 0;
  }
}

/** Write events back, replacing the log. Never throws. */
export function writeEvents(events) {
  if (!ensureDirectory()) {
    return false;
  }

  try {
    writeFileSync(eventsFile(), events.map((event) => JSON.stringify(event)).join("\n") + (events.length > 0 ? "\n" : ""), { mode: TELEMETRY_FILE_MODE });
    restrictFile(eventsFile());

    return true;
  } catch {
    return false;
  }
}
