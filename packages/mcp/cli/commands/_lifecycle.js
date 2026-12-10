/** Install and uninstall commands (agent catalog + service). */

import { entrypoint, print, printJson } from "./_shared.js";
import { applySurfaceEnv, surfaceOf } from "../install/_surface-flags.js";
import { formatInstallResult, formatUninstallResult } from "../_tui-formats.js";
import { installAgent } from "../install/index.js";
import { checkLevel } from "./_lifecycle-install.js";
import { uninstallFromAgent } from "../_uninstall.js";
import { removeCommandFiles } from "./_targets-remove.js";
import { removeGlobalSkills } from "../skills-install/_uninstall.js";
import { forgetInstall, readManifest, recordInstall } from "../install/_manifest.js";
import { reclaimConfiguration } from "../setup/_config-reclaim.js";
import { getRuntimePaths } from "../paths/index.js";
import { rmSync } from "node:fs";
import { join } from "node:path";
function installCommand(opts) {
  const level = checkLevel(opts);

  if (!level.ok) {
    for (const refusal of level.refusals) {
      process.stderr.write(`install: ${refusal.id} reaches ${refusal.ceiling}, not ${opts.level}\n`);

      for (const gap of refusal.missing) {
        process.stderr.write(`  ${gap.rung}: ${gap.reason}\n`);
      }
    }

    process.exitCode = 1;

    return;
  }

  // The narrow path owns no plan, but the surface answer still has to land:
  // same mirror the plan tasks use (see cli/installers/_env.js).
  const surface = typeof opts.surface === "string" ? surfaceOf({ surface: opts.surface }) : (opts.surface ?? null);
  applySurfaceEnv(surface);

  let result;

  try {
    result = installAgent({
      agent: opts.agent,
      force: opts.force,
      dryRun: opts.dryRun,
      global: opts.global,
      mode: opts.mode,
      entrypoint,
      hooks: level.hooks,
      commands: opts.commands !== false,
      level: opts.level ?? null,
    });
  } catch (error) {
    // A refusal is an answer, not a crash: the reader gets the sentence the
    // installer wrote - which names the reason - and a stack trace helps nobody.
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;

    return;
  }

  if (opts.json) {
    printJson(result);
  } else {
    print(formatInstallResult(result));
  }

  if (result.ok && !opts.dryRun) {
    recordInstall({ agent: opts.agent, mode: opts.mode ?? "stdio", dryRun: opts.dryRun });
  }

  if (!result.ok) {
    process.exitCode = 1;
  }
}

/**
 * Uninstall rule-mcp from an agent/IDE.
 * Removes the rule-mcp entry from the agent config file.
 *
 * @param {{ agent: string, dryRun: boolean }} opts
 */
async function uninstallCommand(opts) {
  // "all" answers what this machine recorded, so an uninstall never relies on
  // re-detecting an agent whose config an earlier release already removed.
  const recorded = readManifest().agents;
  const targets = opts.agent === "all" && recorded.length > 0 ? recorded : [opts.agent];
  const results = targets.map((agent) => uninstallFromAgent({ agent, dryRun: opts.dryRun }));
  // The command files outlive the config entries this run edits, and an install
  // rewrites them, so a machine that reinstalls must not keep the previous build's.
  const commandFiles = removeCommandFiles({ dryRun: opts.dryRun });
  // A full uninstall takes the skills with it: they are files this project wrote,
  // and leaving them behind means the next session still lists `rule-*` skills whose
  // server is gone. One agent's uninstall leaves the global skills alone.
  const sweptSkills = opts.agent === "all" ? removeGlobalSkills({ dryRun: opts.dryRun }) : [];
  const result = {
    ok: results.every((entry) => entry.ok),
    dryRun: opts.dryRun,
    note: `Removed rule-mcp from ${targets.join(", ")}.`,
    agents: results.flatMap((entry) => entry.agents),
    uninstalled: Object.assign({}, ...results.map((entry) => entry.uninstalled)),
    commandFiles,
    skills: sweptSkills.flatMap((entry) => entry.removed),
  };

  if (result.ok && !opts.dryRun) {
    for (const agent of result.agents) {
      forgetInstall({ agent, dryRun: opts.dryRun });
    }

    // The switches and the records outlive the agent configs an uninstall
    // removes: a kept env.json kept saying a project had a tokensave choice
    // nobody made. Purge deletes the home wholesale instead.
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

/**
 * List or call MCP tools directly.
 *
 * @param {{ subcommand: string, toolName?: string, json?: string }} opts
 */

export { installCommand, uninstallCommand };
