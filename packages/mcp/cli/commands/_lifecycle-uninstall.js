/** The uninstall command body, kept separate so the lifecycle barrel stays small. */

import { rmSync } from "node:fs";
import { join } from "node:path";

import { entrypoint, print, printJson } from "./_shared.js";
import { formatUninstallResult } from "../_tui-formats.js";
import { uninstallFromAgent } from "../_uninstall.js";
import { removeCommandFilesReport } from "./_targets-remove.js";
import { removeGlobalSkills } from "../skills-install/_uninstall.js";
import { forgetInstall, readManifest } from "../install/_manifest.js";
import { reclaimConfiguration } from "../setup/_config-reclaim.js";
import { getRuntimePaths } from "../paths/index.js";

/**
 * Uninstall rule-mcp from an agent/IDE.
 * Removes the rule-mcp entry from the agent config file and sweeps its declared files.
 *
 * @param {{ agent: string, dryRun: boolean, purge?: boolean, keepConfig?: boolean, json?: boolean, interactive?: boolean, confirm?: Function }} opts
 */
async function uninstallCommand(opts) {
  const targets = [opts.agent];
  const results = targets.map((agent) => uninstallFromAgent({ agent, dryRun: opts.dryRun }));
  const commandReport = removeCommandFilesReport({ dryRun: opts.dryRun });
  const sweptSkills = opts.agent === "all" ? removeGlobalSkills({ dryRun: opts.dryRun }) : [];
  const result = {
    ok: results.every((entry) => entry.ok),
    dryRun: opts.dryRun,
    note: `Removed rule-mcp from ${opts.agent === "all" ? "all detected agents" : opts.agent}.`,
    agents: results.flatMap((entry) => entry.agents),
    uninstalled: Object.assign({}, ...results.map((entry) => entry.uninstalled)),
    commandFiles: commandReport.removed,
    skills: sweptSkills.flatMap((entry) => entry.removed),
    swept: [...results.flatMap((entry) => entry.swept ?? []), ...commandReport.removed.map((file) => ({ file, status: opts.dryRun ? "planned" : "removed" }))],
    kept: [...results.flatMap((entry) => entry.kept ?? []), ...commandReport.kept],
    verifiedAbsent: results.flatMap((entry) => entry.verifiedAbsent ?? []),
  };

  if (result.ok && !opts.dryRun) {
    for (const agent of result.agents) {
      forgetInstall({ agent, dryRun: opts.dryRun });
    }

    result.reclaimed = opts.purge
      ? []
      : await reclaimConfiguration({
          dryRun: opts.dryRun,
          keepConfig: opts.keepConfig,
          json: opts.json,
          interactive: opts.interactive !== false && process.stdin.isTTY,
          confirm: opts.confirm,
        });

    if (opts.purge) {
      const home = getRuntimePaths().homeDir;

      if (opts.keepConfig) {
        for (const dir of ["projects", "state", "data"]) {
          rmSync(join(home, dir), { recursive: true, force: true });
        }
      } else {
        rmSync(home, { recursive: true, force: true });
      }
    }
  }

  if (opts.json) {
    printJson(result);
  } else {
    print(formatUninstallResult(result));
  }
}

export { uninstallCommand };
