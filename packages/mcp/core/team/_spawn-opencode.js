/**
 * @module core/team/spawn-opencode
 *
 * The OpenCode worker argv, built from the roster row and nothing else (WS11-T3).
 *
 * `opencode run --help` on v2.6.5 documents `--session`, `--title`, `--agent`,
 * `--worktree`, `--model` and `--auto`. Auto approval is the owner's choice: the
 * flag is passed only when the roster row carries `auto: true`.
 */

/**
 * The OpenCode argv for one roster row, or the reasons it cannot be built.
 *
 * @param {{ member: object, bootstrap: string, permission?: string, settings?: string[] }} options
 * @returns {{ ok: true, args: string[] }|{ ok: false, reasons: string[] }}
 */
export function opencodeArgv({ member, bootstrap, permission, settings = [] }) {
  const reasons = [];

  if (permission) {
    reasons.push("opencode run documents no --permission-mode flag; set an approval policy on the runtime");
  }

  if (settings.length > 0) {
    reasons.push("opencode run documents no --settings flag");
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const worktree = member?.worktree;

  const args = [
    "run",
    ...(member?.session ? ["--session", member.session] : []),
    ...(member?.name ? ["--title", member.name] : []),
    ...(member?.agent ? ["--agent", member.agent] : []),
    ...(worktree ? ["--worktree", worktree] : []),
    ...(member?.model ? ["--model", member.model] : []),
    ...(member?.auto === true ? ["--auto"] : []),
    bootstrap,
  ];

  return { ok: true, args };
}
