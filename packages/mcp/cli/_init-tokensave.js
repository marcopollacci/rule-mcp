/** The tokensave half of `init`: create the graph, or say why not. */

import { execFileSync } from "node:child_process";

import { accessSync, constants, statSync } from "node:fs";
import { resolve } from "node:path";

import { probeFilesystem } from "../core/tokensave/index.js";

/** Why a command failed, as one line. */
const reasonOf = (error) => String(error?.stderr ?? error?.message ?? error);

/**
 * The tokensave binary on the PATH, or nothing.
 *
 * @returns {string|undefined}
 */
export function findTokensave({ platform = process.platform, path = process.env.PATH, pathExt = process.env.PATHEXT } = {}) {
  const windows = platform === "win32";
  // execFile can launch native binaries directly. Batch wrappers require a shell.
  const extensions = windows ? (pathExt || ".EXE;.COM").split(";").filter((ext) => [".exe", ".com"].includes(ext.toLowerCase())) : [""];

  for (const directory of (path ?? "").split(windows ? ";" : ":")) {
    if (!directory) {
      continue;
    }

    for (const extension of extensions) {
      const candidate = resolve(directory.replace(/^"(.*)"$/, "$1"), `tokensave${extension}`);

      try {
        if (statSync(candidate).isFile()) {
          accessSync(candidate, windows ? constants.F_OK : constants.X_OK);

          return candidate;
        }
      } catch {
        // Keep checking PATH entries.
      }
    }
  }

  return;
}

/**
 * Initialize the graph, reporting `existing` for a project that already has one.
 *
 * @param {string} projectDir
 * @param {object} [options]
 * @returns {string|undefined}
 */
export function initTokensave(projectDir, options = {}) {
  const binary = (options.tokensaveBinary ?? findTokensave)();

  if (!binary) {
    return "not installed";
  }

  const run = options.run ?? ((command, args, runOptions) => execFileSync(command, args, { ...runOptions, stdio: ["ignore", "pipe", "pipe"] }));
  const probe = options.probe ?? probeFilesystem;

  if (probe(projectDir).available) {
    return "existing";
  }

  try {
    run(binary, ["init"], { cwd: projectDir });

    return "initialized";
  } catch (error) {
    const reason = reasonOf(error);

    return /already initiali[sz]ed/i.test(reason) ? "existing" : `failed: ${reason.split("\n", 1)[0]}`;
  }
}
