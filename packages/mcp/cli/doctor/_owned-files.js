/** The doctor files section: declared host files, markers and foreign owners. */

import { existsSync } from "node:fs";
import { basename, join } from "node:path";

import { color, section } from "../index.js";
import { ownedFileRows } from "../installers/_sweep.js";
import { catalogHosts } from "../installers/hosts/_core.js";
import { ownedEntries, piAgentDir } from "../installers/hosts/_owned.js";

/** The Tokensave extension a doctor must name but never own. */
export function tokensaveFileRow() {
  const file = join(piAgentDir(), "extensions", "tokensave.ts");

  return { file, exists: existsSync(file), owner: "tokensave uninstall --agent pi" };
}

/** The per-host declaration and marker state for the doctor report. */
export function hostFileReport() {
  const rows = ownedFileRows();
  const hosts = catalogHosts()
    .filter((id) => ownedEntries(id).length > 0)
    .map((host) => ({ host, files: rows.filter((row) => row.host === host) }));

  return { hosts, tokensave: tokensaveFileRow() };
}

/** Render the Host files section of the doctor report. */
export function filesSection(report) {
  const data = report.hostFiles ?? { hosts: [], tokensave: tokensaveFileRow() };
  const lines = ["", section("Host files", "📄")];

  for (const entry of data.hosts) {
    const stateOf = (row) => {
      if (!row.exists) {
        return "absent";
      }

      return row.marked ? "present, marked" : "present, unmarked";
    };
    const states = entry.files.map((row) => `${basename(row.file)}: ${stateOf(row)}`);
    const leftovers = entry.files.filter((row) => row.exists && row.marked);

    if (leftovers.length > 0) {
      lines.push(`  ⚠️  ${color(entry.host.padEnd(10), "yellow")} ${states.join("; ")}`);
      lines.push(`     remove with \`rule-mcp uninstall --agent ${entry.host}\``);
    } else {
      lines.push(`  ${color("○", "dim")} ${entry.host.padEnd(10)} ${states.join("; ")}`);
    }
  }

  if (data.tokensave?.exists) {
    lines.push(`  ⚠️  tokensave.ts present at ${color(data.tokensave.file, "dim")} - not ours; remove with \`${data.tokensave.owner}\``);
  }

  lines.push("");

  return lines;
}
