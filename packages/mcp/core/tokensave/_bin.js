/** Locate the TokenSave executable on PATH without spawning a shell. */

import { accessSync, constants, statSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Find an executable on PATH.
 *
 * Windows uses PATHEXT and accepts batch shims; POSIX checks the execute bit.
 * A quoted PATH entry (common on Windows) is unquoted before the lookup.
 *
 * @param {string} name
 * @param {{ platform?: string, path?: string, pathExt?: string }} [options]
 * @returns {string|undefined}
 */
export function findExecutable(name, { platform = process.platform, path = process.env.PATH ?? process.env.Path, pathExt = process.env.PATHEXT ?? process.env.PathExt } = {}) {
  const windows = platform === "win32";
  const extensions = windows
    ? String(pathExt || ".COM;.EXE;.BAT;.CMD")
        .split(";")
        .filter(Boolean)
    : [""];

  for (const rawDirectory of String(path ?? "").split(windows ? ";" : ":")) {
    const directory = rawDirectory.replace(/^"(.*)"$/, "$1");

    if (!directory) {
      continue;
    }

    for (const extension of extensions) {
      const candidate = resolve(directory, `${name}${extension}`);

      try {
        if (statSync(candidate).isFile()) {
          accessSync(candidate, windows ? constants.F_OK : constants.X_OK);

          return candidate;
        }
      } catch {
        // Keep checking the remaining PATH entries.
      }
    }
  }

  return;
}

/** The tokensave binary on the PATH, or undefined. */
export function findTokensaveBinary(options = {}) {
  return findExecutable("tokensave", options);
}

/**
 * Build the executable and argument list for one TokenSave invocation.
 *
 * A Windows .cmd or .bat shim needs a shell; a native binary is launched
 * directly. When no binary resolves, keep the bare name so the spawn failure is
 * reported as the usual unavailable transport result.
 *
 * @param {string[]} args
 * @param {{ platform?: string, env?: NodeJS.ProcessEnv, find?: Function }} [options]
 * @returns {{ file: string, args: string[], shell: boolean }}
 */
export function tokensaveCommand(args, { platform = process.platform, env = process.env, find = findTokensaveBinary } = {}) {
  const binary = find({ platform, path: env.PATH ?? env.Path, pathExt: env.PATHEXT ?? env.PathExt });

  if (!binary) {
    return { file: "tokensave", args, shell: false };
  }

  return { file: binary, args, shell: platform === "win32" && /\.(?:cmd|bat)$/i.test(binary) };
}
