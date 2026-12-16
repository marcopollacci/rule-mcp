/** @module cli/install/agent-remove - take this server's install out of one agent */

import { existsSync, readFileSync } from "node:fs";

import { allAgents, uninstallers } from "../installers/index.js";
import { deprecatedAgents } from "../installers/index.js";
import { hostRecord } from "../installers/hosts/_core.js";
import { sweepHostFiles } from "../installers/_sweep.js";
import { forgetHost, readManifest } from "./_manifest.js";
import { stopGuardDaemonProcess } from "../guard/_process.js";

/** Whether the host config still names this server, so the entry edit applies. */
function hasEntry(name) {
  const record = hostRecord(name);

  if (!record) {
    return false;
  }

  const key = record.key;

  return [record.server.file, ...record.legacy].some((file) => existsSync(file) && readFileSync(file, "utf8").includes(key));
}

/**
 * Remove this server's install from one agent.
 *
 * @param {{ agent: string, dryRun?: boolean }} args
 */
export const uninstallAgent = ({ agent, dryRun = false }) => {
  // Legacy names redirect to their successor (windsurf -> devin).
  const redirect = agent === "all" ? undefined : deprecatedAgents.get(agent);
  const target = redirect ?? agent;
  // `--agent all` sweeps the live catalog (which holds no deprecated names).
  const selected = target === "all" ? allAgents.filter((name) => !deprecatedAgents.has(name)) : [target];
  const warnings = redirect ? [`"${agent}" is deprecated - use "${redirect}" instead.`] : [];
  const surfacedWarnings = warnings.length > 0 ? warnings : undefined;

  if (!uninstallers[target] && target !== "all") {
    throw new Error(`Unsupported agent: "${agent}". Supported agents: ${allAgents.join(", ")}`);
  }

  const result = {};
  const swept = [];

  for (const name of selected) {
    if (!uninstallers[name]) {
      result[name] = { error: `No uninstaller for "${name}"` };
      continue;
    }

    try {
      let files = [];

      if (target !== "all" || hasEntry(name)) {
        const raw = uninstallers[name]({ dryRun });
        files = Array.isArray(raw) ? raw : raw ? [raw] : [];
      }

      const entries = sweepHostFiles({ agents: [name], dryRun });
      swept.push(...entries);
      const removed = entries.filter((entry) => entry.status === "removed" || entry.status === "planned").map((entry) => entry.file);
      result[name] = [...new Set([...files, ...removed])];
      forgetHost({ agent: name, dryRun });
    } catch (error) {
      result[name] = { error: error.message };
    }
  }

  if (!dryRun && readManifest().agents.length === 0) {
    stopGuardDaemonProcess({ dryRun });
  }

  const kept = swept.filter((entry) => entry.status === "kept").map((entry) => entry.file);
  const verifiedAbsent = swept.filter((entry) => entry.status === "absent").map((entry) => entry.file);

  return { ok: true, dryRun, uninstalled: result, warnings: surfacedWarnings, swept, kept, verifiedAbsent };
};
