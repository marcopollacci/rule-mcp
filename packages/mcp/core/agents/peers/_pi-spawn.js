/**
 * @module core/agents/peers/pi-spawn
 *
 * The argv for a pi worker, built as an array and never as a shell string
 * (WS12-T8). Two modes, both documented by `pi --help` on 1.8.0:
 *
 * - `one-shot`: `--print` runs one prompt and exits.
 * - `rpc`: `--mode rpc` keeps the child alive for `prompt`, `steer` and `abort`.
 *
 * The caller chooses the session id with `--session-id`, so a roster reserves
 * membership before the process starts. The working directory is not a flag:
 * pi runs in the directory it was spawned from, so the spawner sets it.
 *
 * A flag pi does not document is refused instead of guessed: `--worktree`,
 * `--permission-mode` and `--agent` belong to other hosts.
 *
 * WS12-T1: the caller-chosen `--session-id` is reserved before the process
 * starts, the name binds from `--name` or `PI_INTERCOM_NAME`, and a live
 * process already holding that id refuses a second one.
 */

import { homedir } from "node:os";
import { join } from "node:path";

import { readPresence } from "./_pi-presence.js";

/** The two worker modes this repository can start. */
export const WORKER_MODES = /** @type {const} */ (["one-shot", "rpc"]);

/** The flags other harnesses have and pi does not, refused by name. */
export const NOT_PI_FLAGS = ["--worktree", "--permission-mode", "--agent", "--bg"];

/** A session id pi accepts: letters, numbers, dot, underscore, dash. */
const SESSION_ID = /^[a-z0-9][a-z0-9._-]*$/i;

/**
 * The argv for one pi worker, or the reasons it cannot be built.
 *
 * @param {{ mode?: "one-shot"|"rpc", sessionId: string, name?: string, prompt?: string, tools?: string, extraFlags?: string[] }} options
 * @returns {{ ok: true, command: string, args: string[] }|{ ok: false, reasons: string[] }}
 */
export function piWorkerArgv({ mode = "one-shot", sessionId, name, prompt, tools, extraFlags = [] } = {}) {
  const reasons = [];

  if (!WORKER_MODES.includes(mode)) {
    reasons.push(`mode must be one of ${WORKER_MODES.join(", ")}`);
  }

  if (typeof sessionId !== "string" || !SESSION_ID.test(sessionId)) {
    reasons.push("sessionId must start with a letter or a number and carry only letters, numbers, dots, underscores or dashes");
  }

  const refused = extraFlags.filter((flag) => NOT_PI_FLAGS.some((known) => flag === known || flag.startsWith(`${known}=`)));

  if (refused.length > 0) {
    reasons.push(`pi documents no ${refused.join(", ")}; the spawner must not invent a flag`);
  }

  if (mode === "one-shot" && (typeof prompt !== "string" || prompt.trim() === "")) {
    reasons.push("a one-shot worker needs a prompt");
  }

  if (mode === "rpc" && prompt !== undefined) {
    reasons.push("an rpc worker takes its prompt on stdin, not in argv");
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const args = ["--session-id", sessionId, ...(name ? ["--name", name] : []), ...(tools ? ["--tools", tools] : []), ...extraFlags];

  return { ok: true, command: "pi", args: mode === "rpc" ? [...args, "--mode", "rpc"] : [...args, "--print", prompt] };
}

/**
 * Why a session id is already held by a live pi process, or null.
 *
 * @param {{ root?: string, sessionId?: string, now?: number, isAlive?: (pid: number) => boolean }} [options]
 * @returns {string|null}
 */
export function piReservationRefusal({ root = join(homedir(), ".pi", "agent", "intercom"), sessionId, now = Date.now(), isAlive } = {}) {
  const live = readPresence({ root, now, ...(isAlive && { isAlive }) }).find((record) => !record.stale && (record.id === sessionId || record.sessionId === sessionId));

  return live ? `a live pi process (pid ${live.pid}) already holds session id ${sessionId}` : null;
}

/**
 * The spawn of one pi worker: the argv, the environment, and the live-id check.
 *
 * @param {{ root?: string, now?: number, isAlive?: (pid: number) => boolean, mode?: "one-shot"|"rpc", sessionId: string, name?: string, prompt?: string, tools?: string, extraFlags?: string[] }} options
 * @returns {{ ok: true, command: string, args: string[], env: Record<string, string> }|{ ok: false, reasons: string[] }}
 */
export function piWorkerSpawn({ root, now, isAlive, ...options } = {}) {
  const argv = piWorkerArgv(options);

  if (!argv.ok) {
    return argv;
  }

  const refusal = piReservationRefusal({ ...(root && { root }), sessionId: options.sessionId, ...(now !== undefined && { now }), ...(isAlive && { isAlive }) });

  if (refusal !== null) {
    return { ok: false, reasons: [refusal] };
  }

  return { ...argv, env: { ...(options.name && { PI_INTERCOM_NAME: options.name }) } };
}
