/**
 * @module core/team/spawn-codex
 *
 * The Codex worker argv, built from the roster row and nothing else (WS10-T4).
 *
 * `codex exec --help` documents the flags this builder emits: `--sandbox`,
 * `--cd` and `--model`. Claude's flags (`-p`, `-n`, `--permission-mode`,
 * `--settings`, `--bg`, `--worktree`) have no place here.
 */

/** The sandbox modes the installed `codex exec --help` lists. */
export const CODEX_SANDBOX_MODES = ["read-only", "workspace-write", "danger-full-access"];

/**
 * The Codex argv for one roster row, or the reasons it cannot be built.
 *
 * @param {{ member: object, bootstrap: string, permission?: string, settings?: string[] }} options
 * @returns {{ ok: true, args: string[] }|{ ok: false, reasons: string[] }}
 */
export function codexArgv({ member, bootstrap, permission, settings = [] }) {
  const reasons = [];

  if (permission) {
    reasons.push("codex exec documents no --permission-mode flag; name a sandbox instead");
  }

  if (settings.length > 0) {
    reasons.push("codex exec documents no --settings flag");
  }

  if (member?.sandbox !== undefined && !CODEX_SANDBOX_MODES.includes(member.sandbox)) {
    reasons.push(`sandbox "${member.sandbox}" is not one of ${CODEX_SANDBOX_MODES.join(", ")}`);
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const args = [
    "exec",
    ...(member.sandbox ? ["--sandbox", member.sandbox] : []),
    ...(member.cd ? ["--cd", member.cd] : []),
    ...(member.model ? ["--model", member.model] : []),
    bootstrap,
  ];

  return { ok: true, args };
}
