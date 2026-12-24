/** @module core/telemetry/flight/export */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getProjectPaths } from "@mcp/cli/paths/index.js";
import { drain, readEvents, restrictFile, TELEMETRY_FILE_MODE } from "../store/index.js";
import { resetProjectId } from "../recorder/_identity.js";
import { toFlight } from "./_envelope.js";
import { pruneExports } from "./_retention.js";
import { redactFlight } from "./_redact.js";

/**
 * Write the recording out as one file, then empty the log.
 *
 * @param {{
 *   projectDir?: string,
 *   home?: string,
 *   exportedAt?: number,
 *   label?: string,
 *   keep?: boolean,
 * }} [options]
 * @returns {{ file: string, flight: object, calls: number, drained: number }}
 */
export function exportFlight(options = {}) {
  const events = readEvents();

  if (events.length === 0) {
    throw new Error("Nothing recorded yet.");
  }

  const exportedAt = options.exportedAt ?? Date.now();
  const full = toFlight(events, { ...options, exportedAt });
  // Redaction is a share-time transform, not a record-time one: the local
  // recording stays complete, and only the copy meant to leave the machine
  // loses prompt text and absolute paths (hardening 2.1).
  const flight = options.redact ? redactFlight(full) : full;

  const { exportsDir } = getProjectPaths(options.projectDir ?? process.cwd());
  mkdirSync(exportsDir, { recursive: true });
  // Named by the moment it was taken, so exports sort chronologically in a
  // directory listing and two of them never collide.
  const stamp = new Date(exportedAt).toISOString().replaceAll(/[.:]/g, "-");
  const file = join(exportsDir, `${stamp}${options.redact ? ".redacted" : ""}.flight`);
  writeFileSync(file, JSON.stringify(flight, undefined, 2), { mode: TELEMETRY_FILE_MODE });
  restrictFile(file);

  // WS3-T5: enforce the export cap after a successful write; a prune failure
  // never fails the export that already landed.
  try {
    pruneExports({ dir: exportsDir, now: exportedAt });
  } catch {
    /* the cap is retried on the next export */
  }

  // Only now, with the file on disk. Draining first would trade a recording for
  // a failed write.
  let drained = 0;

  if (!options.keep) {
    drained = drain().removed;
    // The id named the window that just closed, so the next call opens a new one.
    resetProjectId();
  }

  return { file, flight, calls: events.length, drained };
}
