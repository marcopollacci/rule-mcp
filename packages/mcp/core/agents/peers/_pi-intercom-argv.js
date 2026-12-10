/**
 * @module core/agents/peers/pi-intercom-argv
 *
 * The argv for one pi-intercom send, built from what the extension documents.
 *
 * WS12-T3 of the intercom adapters plan. The extension ships
 * `bin/pi-intercom.mjs send --to <name> --text <text> --kind <kind> --id <id>
 * --json`, so this side builds an argument list and never a shell string. A
 * caller error is refused here, before anything is spawned, and the reasons say
 * what is wrong.
 */

/** The kinds the command accepts. */
export const PI_INTERCOM_KINDS = /** @type {const} */ (["message", "prompt", "command"]);

/** The binary the package installs, resolved on PATH unless `PI_INTERCOM_BIN` names one. */
export const PI_INTERCOM_BIN = "pi-intercom";

/** The longest envelope id the sender validates. */
const MAX_ID = 128;

/**
 * A bin that is a script is run by this very node.
 *
 * The package ships `bin/pi-intercom.mjs`, and a file whose mode lost its
 * executable bit answers `EACCES`, which reads as "the command is missing".
 * Naming the interpreter makes the mode and the PATH shim irrelevant, and a
 * plain bin name is still spawned as it is.
 */
const SCRIPT = /\.(?:mjs|cjs|js)$/u;

/**
 * The command and arguments for one send.
 *
 * @param {{ to?: string, text?: string, kind?: string, id?: string, bin?: string }} [options]
 * @returns {{ ok: boolean, command: string, args: string[], reasons: string[] }}
 */
export function piIntercomArgv({ to, text, kind = "message", id, bin = process.env.PI_INTERCOM_BIN || PI_INTERCOM_BIN } = {}) {
  const target = String(to ?? "").trim();
  const body = String(text ?? "").trim();
  const envelope = String(id ?? "").trim();
  const reasons = [];

  if (target === "") {
    reasons.push("a peer name is required: the command addresses a session by name");
  }

  if (body === "") {
    reasons.push("a message text is required: an empty send carries nothing");
  }

  if (!PI_INTERCOM_KINDS.includes(kind)) {
    reasons.push(`kind must be one of ${PI_INTERCOM_KINDS.join(", ")}`);
  }

  if (envelope !== "" && (envelope.length > MAX_ID || /[\r\n]/u.test(envelope))) {
    reasons.push(`an envelope id is 1 to ${MAX_ID} characters on one line`);
  }

  if (reasons.length > 0) {
    return { ok: false, command: bin, args: [], reasons };
  }

  const command = SCRIPT.test(bin) ? process.execPath : bin;
  const args = [...(command === bin ? [] : [bin]), "send", "--to", target, "--text", body, "--kind", kind, ...(envelope === "" ? [] : ["--id", envelope]), "--json"];

  return { ok: true, command, args, reasons: [] };
}
