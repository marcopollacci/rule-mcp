/**
 * @module core/agents/peers/codex-queue
 *
 * The documented Codex CLI queue command, built as an argv and read back as an
 * outcome (WS9-T6 and T7 of the intercom adapters plan).
 *
 * `codex queue --thread <uuid|exact name> --message <text> [--resume]` is the
 * native path. Three facts decide the mapping, all from `codex queue --help` on
 * `codex-cli 0.174.0`:
 *
 * - the text is a nudge, so the caller sends a ledger item id, never an item;
 * - `--resume` "tries to resume the thread", and "a failed resume produces a
 *   warning and the command still succeeds", so exit zero proves queueing and
 *   never proves activation;
 * - a thread is addressed by UUID or exact name, and nothing else.
 *
 * Activation is therefore its own outcome, always `unconfirmed` when asked: the
 * command's exit status is not a proof of a resumed turn, and a warning is the
 * only sign that the try failed.
 */

/** The flags `codex queue` documents. Anything else is refused. */
export const QUEUE_FLAGS = ["--thread", "--message", "--resume", "--enable", "--disable"];

/** Placeholder text a caller must replace: the argv builder never invents one. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The argv for one queued nudge, or the reasons it cannot be built.
 *
 * @param {{ thread: string, message: string, resume?: boolean, enable?: string[], disable?: string[] }} options
 * @returns {{ ok: true, command: string, args: string[] }|{ ok: false, reasons: string[] }}
 */
export function codexQueueArgv({ thread, message, resume = false, enable = [], disable = [] } = {}) {
  const reasons = [];
  const id = String(thread ?? "").trim();
  const text = String(message ?? "").trim();

  if (!UUID.test(id)) {
    reasons.push("thread must be the native session UUID; a generated title is not an address");
  }

  if (text === "") {
    reasons.push("a queued nudge needs a message");
  }

  if (resume && (enable.length > 0 || disable.length > 0)) {
    reasons.push("resume is its own capability; a feature toggle belongs to the one-shot worker");
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const args = ["queue", "--thread", id, "--message", text, ...(resume ? ["--resume"] : [])];

  for (const feature of enable) {
    args.push("--enable", feature);
  }

  for (const feature of disable) {
    args.push("--disable", feature);
  }

  return { ok: true, command: "codex", args };
}

/**
 * What one queue run established, kept apart on purpose.
 *
 * @param {{ status: number|null, stderr?: string, stdout?: string, resumeAsked?: boolean }} run
 * @returns {{ queued: boolean, activated: "not-asked"|"confirmed"|"unconfirmed", warning: string|null, reason: string|null }}
 */
export function queueOutcome({ status, stderr = "", stdout = "", resumeAsked = false } = {}) {
  const output = `${stdout}\n${stderr}`.trim();
  const failed = status !== 0 || /unknown (thread|session)|no such (thread|session)|invalid/i.test(output);

  if (failed) {
    return { queued: false, activated: "not-asked", warning: null, reason: output === "" ? "the queue command failed without saying why" : output };
  }

  const warning = /resume/i.test(output) && /warn|fail/i.test(output) ? output : null;

  return {
    queued: true,
    activated: resumeAsked ? "unconfirmed" : "not-asked",
    warning,
    reason: null,
  };
}
