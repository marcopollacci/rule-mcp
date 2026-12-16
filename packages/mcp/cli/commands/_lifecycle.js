/** Install and uninstall commands (agent catalog + service). */

import { entrypoint, print, printJson } from "./_shared.js";
import { applySurfaceEnv, surfaceOf } from "../install/_surface-flags.js";
import { formatInstallResult } from "../_tui-formats.js";
import { installAgent } from "../install/index.js";
import { checkLevel } from "./_lifecycle-install.js";
import { recordInstall } from "../install/_manifest.js";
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

export { uninstallCommand } from "./_lifecycle-uninstall.js";

/**
 * List or call MCP tools directly.
 *
 * @param {{ subcommand: string, toolName?: string, json?: string }} opts
 */

export { installCommand };
