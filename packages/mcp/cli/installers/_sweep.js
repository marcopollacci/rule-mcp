/**
 * Sweep the files each host record declares, whether or not its config still
 * names this server. Config edits follow the config entry; file sweeps follow
 * the declaration, and the marker decides ownership.
 */

import { existsSync, readFileSync, rmSync } from "node:fs";

import { hasGeneratedMarker } from "../../core/agents/_generated.js";
import { HOOK_MARKER } from "../../core/agents/_hook-commands.js";
import { removeHookFile } from "../install/_hook-files.js";
import { catalogHosts } from "./hosts/_core.js";
import { ownedEntries } from "./hosts/_owned.js";

/** Whether a file carries the marker that proves this project wrote it. */
function markerPresent(kind, text) {
  return kind === "hook" ? text.includes(HOOK_MARKER) || /"marker"\s*:\s*"rule-mcp"/u.test(text) : hasGeneratedMarker(text);
}

/** Remove one file only when its content carries the ownership marker. */
function sweepFile(file, kind, dryRun) {
  if (!existsSync(file)) {
    return "absent";
  }

  const text = readFileSync(file, "utf8");

  if (!markerPresent(kind, text)) {
    return "kept";
  }

  if (!dryRun) {
    rmSync(file, { force: true });
  }

  return dryRun ? "planned" : "removed";
}

/**
 * The marker state for every declared file, for the doctor report.
 *
 * @returns {Array<{ host: string, file: string, kind: string, exists: boolean, marked: boolean }>}
 */
export function ownedFileRows(agents = catalogHosts()) {
  const rows = [];

  for (const host of agents) {
    for (const { file, kind } of ownedEntries(host)) {
      const exists = existsSync(file);
      const text = exists ? readFileSync(file, "utf8") : "";
      rows.push({ host, file, kind, exists, marked: exists && markerPresent(kind, text) });
    }
  }

  return rows;
}

/** Hosts whose declared files are still on disk, configured or not. */
export function hostsWithOwnedFiles() {
  return catalogHosts().filter((host) => ownedEntries(host).some(({ file }) => existsSync(file)));
}

/**
 * Sweep the declared files for the given hosts.
 *
 * @param {{ agents?: string[], dryRun?: boolean }} [options]
 * @returns {Array<{ host: string, file: string, kind: string, status: "removed"|"planned"|"kept"|"absent" }>}
 */
export function sweepHostFiles({ agents = catalogHosts(), dryRun = false } = {}) {
  const results = [];

  for (const host of agents) {
    for (const { file, kind } of ownedEntries(host)) {
      let status;

      if (kind === "hook" && existsSync(file) && markerPresent("hook", readFileSync(file, "utf8"))) {
        const cleaned = removeHookFile({ agent: host, dryRun });

        status = cleaned === null ? "kept" : dryRun ? "planned" : "removed";
      } else {
        status = sweepFile(file, kind, dryRun);
      }

      results.push({ host, file, kind, status });
    }
  }

  return results;
}
