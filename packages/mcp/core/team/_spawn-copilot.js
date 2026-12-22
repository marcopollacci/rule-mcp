/**
 * @module core/team/spawn-copilot
 *
 * The Copilot worker argv, built from the roster row and nothing else (WS13-T1).
 *
 * `copilot --help` on 1.0.129 documents `-p/--prompt`, `--session-id` and
 * `-n/--name`. The roster UUID is reserved before the process starts and binds
 * the member before its first write. Trust flags (`--trust-folder`, `--allow-all`,
 * `--yolo` and the `--allow-all-*` family) are refused: the owner has not chosen
 * them for the worker.
 */

/** The trust flags this builder never passes; `--allow-all` covers its family. */
export const COPILOT_REFUSED_FLAGS = [
  "--trust-folder",
  "--allow-all",
  "--yolo",
  "--allow-all-paths",
  "--allow-all-tools",
  "--allow-all-urls",
  "--allow-all-mcp-server-instructions",
];

/**
 * The Copilot argv for one roster row, or the reasons it cannot be built.
 *
 * @param {{ member: object, bootstrap: string, permission?: string, settings?: string[], extraFlags?: string[] }} options
 * @returns {{ ok: true, args: string[] }|{ ok: false, reasons: string[] }}
 */
export function copilotArgv({ member, bootstrap, permission, settings = [], extraFlags = [] } = {}) {
  const reasons = [];

  if (permission) {
    reasons.push("copilot documents no --permission-mode flag");
  }

  if (settings.length > 0) {
    reasons.push("copilot documents no --settings flag");
  }

  for (const flag of extraFlags) {
    const name = String(flag).split("=", 1)[0];

    if (COPILOT_REFUSED_FLAGS.includes(name)) {
      reasons.push(`${name} is refused: the owner has not chosen that trust level for this worker`);
    }
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const args = [
    "--prompt",
    bootstrap,
    ...(member?.session ? ["--session-id", member.session] : []),
    ...(member?.name ? ["--name", member.name] : []),
    ...(member?.model ? ["--model", member.model] : []),
    ...extraFlags,
  ];

  return { ok: true, args };
}
