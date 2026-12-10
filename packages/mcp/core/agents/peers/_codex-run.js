/**
 * @module core/agents/peers/codex-run
 *
 * Running the documented queue command and reading it back. The spawn is a
 * seam so a fake subprocess can stand in, and the argv never becomes a shell
 * string (WS9-T2 and T6).
 */

import { spawnSync } from "node:child_process";

import { codexQueueArgv, queueOutcome } from "./_codex-queue.js";

/**
 * Queue one nudge, and report what it established.
 *
 * @param {{ thread: string, message: string, resume?: boolean, spawn?: typeof spawnSync }} options
 * @returns {{ ok: boolean, queued: boolean, activated: string, warning: string|null, reason: string|null, args: string[] }}
 */
export function runCodexQueue({ thread, message, resume = false, spawn = spawnSync } = {}) {
  const argv = codexQueueArgv({ thread, message, resume });

  if (!argv.ok) {
    return { ok: false, queued: false, activated: "not-asked", warning: null, reason: argv.reasons.join("; "), args: [] };
  }

  const run = spawn(argv.command, argv.args, { encoding: "utf8", timeout: 15_000, killSignal: "SIGKILL" });
  const outcome = queueOutcome({ status: run.status, stderr: run.stderr ?? "", stdout: run.stdout ?? "", resumeAsked: resume });

  return { ok: outcome.queued, ...outcome, args: argv.args };
}
