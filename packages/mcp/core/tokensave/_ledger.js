/**
 * @module core/tokensave/ledger
 *
 * The TokenSave savings ledger, read from its CLI for the stats tool.
 *
 * The ledger is global to the machine, so a failure to read it is a missing
 * number, not an error: the local telemetry the stats tool already reports
 * stands on its own.
 */

import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";

import { tokensaveCommand } from "./_bin.js";

const execFileAsync = promisify(execFile);

/** The default window the ledger reports. */
export const DEFAULT_RANGE = "30d";

/** Run the CLI and return its stdout. */
function defaultExec(file, args, options) {
  return execFileSync(file, args, { encoding: "utf8", ...options });
}

/** Run the CLI asynchronously and return its stdout. */
async function defaultExecAsync(file, args, options) {
  const { stdout } = await execFileAsync(file, args, { encoding: "utf8", ...options });

  return stdout;
}

/**
 * The TokenSave savings ledger, or null when it cannot be read.
 *
 * @param {string} [projectDir]
 * @param {{ range?: string, exec?: Function }} [options]
 * @returns {{ saved_tokens?: number, calls?: number, usd?: number, range?: string }|null}
 */
export function tokensaveGain(projectDir = process.cwd(), { range = DEFAULT_RANGE, exec = defaultExec, find, platform } = {}) {
  try {
    const command = tokensaveCommand(["gain", "--json", "--range", range], { find, platform });

    return JSON.parse(exec(command.file, command.args, { cwd: projectDir, timeout: 10_000, ...(command.shell && { shell: true }) }));
  } catch {
    return null;
  }
}

/**
 * The TokenSave savings ledger asynchronously, or null when it cannot be read.
 *
 * @param {string} [projectDir]
 * @param {{ range?: string, exec?: Function }} [options]
 * @returns {Promise<{ saved_tokens?: number, calls?: number, usd?: number, range?: string }|null>}
 */
export async function tokensaveGainAsync(projectDir = process.cwd(), { range = DEFAULT_RANGE, exec = defaultExecAsync, find, platform } = {}) {
  try {
    const command = tokensaveCommand(["gain", "--json", "--range", range], { find, platform });

    return JSON.parse(await exec(command.file, command.args, { cwd: projectDir, timeout: 10_000, ...(command.shell && { shell: true }) }));
  } catch {
    return null;
  }
}
