/**
 * @module cli/commands/targets-remove
 *
 * Remove the command files this project wrote, from the directories an install
 * resolves to.
 *
 * Ownership is the `rule` namespace inside a directory the catalog declares, which
 * is the rule the skills uninstall already uses: `rule.md` and `rule-<name>.<ext>`
 * are ours, `caveman.md` is not. The directories come from the command targets, not
 * from detection, because a host whose config an earlier uninstall edited still
 * holds the files.
 */

import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

import { hasGeneratedMarker } from "../../core/agents/_generated.js";
import { commandNames } from "../../core/agents/commands/index.js";
import { resolveCommandTargets } from "../../core/agents/command-targets/index.js";
import { resolvedTargets } from "./_targets-resolve.js";

/** The extensions an install writes, one per format the catalog serves. */
export const COMMAND_EXTENSIONS = [".md", ".toml", ".mdc"];

/**
 * Every file name an install could have written, for the commands this build has.
 *
 * @param {string[]} [names]
 * @returns {Set<string>}
 */
export function commandFileNames(names = commandNames()) {
  return new Set(names.flatMap((name) => COMMAND_EXTENSIONS.map((extension) => `${name}${extension}`)));
}

/**
 * The directories an install writes commands into.
 *
 * @param {{ agent?: string }} [opts]
 * @returns {string[]}
 */
export function commandDirs(opts = {}) {
  return [...new Set(resolvedTargets(opts).map((target) => target.dir))];
}

/**
 * The directories an install could have written into, detected or not.
 *
 * A sweep cannot ask detection: an agent whose config an earlier uninstall edited
 * no longer looks configured, and its command files are still there.
 *
 * @returns {string[]}
 */
export function allCommandDirs() {
  return [...new Set(resolveCommandTargets({ detectedOnly: false, includeLegacy: true }).map((target) => target.dir))];
}

/**
 * Remove owned command files that carry the generated marker, and report the
 * unmarked files left for their author.
 *
 * @param {{ dirs?: string[], names?: string[], dryRun?: boolean }} [options]
 * @returns {{ removed: string[], kept: string[] }}
 */
export function removeCommandFilesReport({ dirs = allCommandDirs(), names = commandNames(), dryRun = false } = {}) {
  const owned = commandFileNames(names);
  const removed = [];
  const kept = [];

  for (const dir of dirs) {
    if (!existsSync(dir)) {
      continue;
    }

    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);

      if (!owned.has(entry) || !statSync(path).isFile()) {
        continue;
      }

      if (!hasGeneratedMarker(readFileSync(path, "utf8"))) {
        kept.push(path);
        continue;
      }

      if (!dryRun) {
        rmSync(path, { force: true });
      }

      removed.push(path);
    }
  }

  return { removed: removed.sort(), kept: kept.sort() };
}

/** Backwards shape: only the paths removed or planned. */
export function removeCommandFiles(options = {}) {
  return removeCommandFilesReport(options).removed;
}
