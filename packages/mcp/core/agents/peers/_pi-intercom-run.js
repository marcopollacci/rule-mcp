/**
 * @module core/agents/peers/pi-intercom-run
 *
 * Running one pi-intercom send and reading it back (WS12-T3 of the intercom
 * adapters plan).
 *
 * The spawn is a seam so a fake subprocess can stand in, exactly as the Codex
 * queue does it. The exit codes are the extension's own: `0` accepted, `1`
 * refused, `2` misuse, `3` no live peer. `--json` answers on stdout, and an
 * unreadable answer is refused with the reason a caller can print, never
 * promoted to a delivery.
 */

import { spawnSync } from "node:child_process";

import { piIntercomArgv } from "./_pi-intercom-argv.js";

/** The reason for each exit code the command documents. */
const EXIT_REASONS = {
  1: "the extension refused the send",
  2: "the command was called with an argument it does not accept",
  3: "no live peer answers to that name",
};

/** Parse the JSON answer, or null when there is none. */
function parsed(stdout) {
  try {
    const value = JSON.parse(String(stdout ?? "").trim());

    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
}

/** The first line of stderr, which is what a refusal says when it is not JSON. */
function stderrLine(stderr) {
  return (
    String(stderr ?? "")
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line !== "") ?? ""
  );
}

/**
 * The outcome of one finished run.
 *
 * @param {{ status?: number|null, stdout?: string, stderr?: string, error?: Error }} run
 * @returns {{ accepted: boolean, refused: boolean, envelopeId: string|null, queued: boolean, reason: string|null, exit: number|null }}
 */
export function sendOutcome({ status = null, stdout = "", stderr = "", error = null } = {}) {
  const refuse = (reason, exit = status) => ({ accepted: false, refused: true, envelopeId: null, queued: false, reason, exit });
  const answer = parsed(stdout);

  if (error) {
    return refuse(`${error.message}; the send did not run`, null);
  }

  if (status === 0) {
    if (!answer || answer.ok !== true) {
      return refuse("the command answered without the JSON an accepted send carries", status);
    }

    return {
      accepted: true,
      refused: answer.refused === true,
      envelopeId: answer.envelopeId ?? null,
      queued: answer.queued === true,
      // WS12-T3: a reply at settle is a third outcome, kept apart from the ack.
      ...(typeof answer.reply === "string" && { reply: answer.reply }),
      ...(typeof answer.replyTo === "string" && { replyTo: answer.replyTo }),
      reason: null,
      exit: status,
    };
  }

  // A refusal carries its own reason when it can: the upstream names it, and
  // stderr is what is left when the answer is not JSON.
  // A refusal names its own reason. The live command answers `error` on exit 3
  // and `reason` on a refused command, so both are read before stderr.
  const named = answer?.reason ?? answer?.error ?? (answer?.refused === true ? "the extension refused this command" : stderrLine(stderr));

  return refuse(named || EXIT_REASONS[status] || `the command exited ${status}`, status);
}

/**
 * Send one message through the installed pi-intercom, and report what it established.
 *
 * @param {{ to?: string, text?: string, kind?: string, id?: string, bin?: string, spawn?: typeof spawnSync }} [options]
 * @returns {{ accepted: boolean, refused: boolean, envelopeId: string|null, queued: boolean, reason: string|null, exit: number|null, args: string[] }}
 */
export function runPiIntercomSend({ to, text, kind, id, bin, spawn = spawnSync } = {}) {
  const argv = piIntercomArgv({ to, text, kind, id, bin });

  if (!argv.ok) {
    return { accepted: false, refused: true, envelopeId: null, queued: false, reason: argv.reasons.join("; "), exit: null, args: [] };
  }

  const run = spawn(argv.command, argv.args, { encoding: "utf8", timeout: 15_000, killSignal: "SIGKILL" });
  const outcome = sendOutcome({ status: run.status, stdout: run.stdout ?? "", stderr: run.stderr ?? "", error: run.error ?? null });

  return { ...outcome, args: argv.args };
}
