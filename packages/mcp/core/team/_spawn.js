/**
 * @module core/team/spawn
 *
 * The command that starts one worker, built from a roster row (WS5 of the
 * intercom team plan).
 *
 * An argument list, never a shell string, and only the flags the host documents.
 * The permission mode and the settings are the roster's: the spawner passes what
 * the row names and adds none of its own, because a permission the roster did not
 * choose is not the spawner's to grant.
 *
 * The bootstrap carries the team, the role and the first call, and no slash
 * command: a command in a message or in a prompt arrives as text and runs
 * nothing, which the analysis recorded as a fact of every chat channel.
 */

/** What each host can start, and how. */
export const SPAWN = {
  claude: { kind: "command", binary: "claude" },
  codex: { kind: "command", binary: "codex" },
  copilot: { kind: "command", binary: "copilot" },
  opencode: { kind: "command", binary: "opencode" },
  pi: { kind: "command", binary: "pi" },
};

/**
 * The bootstrap a worker reads first.
 *
 * @param {{ teamId: string, name: string, role: string, setup?: string }} options
 * @returns {string}
 */
export function bootstrapFor({ teamId, name, role, setup }) {
  return [
    `You are ${name}, the ${role} member of team ${teamId}.`,
    `Read your ledger first: \`rule_tool_team\` with action=join, caller=<your session id>, member=${name}.`,
    "Then acknowledge the items you were given and do the step they name. Do not run anyone else's step.",
    ...(setup ? [`Setup the roster names for this worktree: ${setup}`] : []),
  ].join(" ");
}

/**
 * The command for one roster row, or the reasons it cannot be built.
 *
 * @param {{ member: object, teamId: string, worktree?: string, permission?: string, settings?: string[], surface?: "cli"|"desktop" }} options
 * @returns {{ ok: true, command: string, args: string[], bootstrap: string }|{ ok: true, instruction: string, bootstrap: string }|{ ok: false, reasons: string[] }}
 */
export function spawnPlan({ member, teamId, worktree, permission, settings = [], surface = "cli" }) {
  const host = SPAWN[member?.host];
  const reasons = [];

  if (!host) {
    reasons.push(`no spawn entry for host "${member?.host}"`);
  }

  if (typeof member?.isolation !== "string") {
    reasons.push("the roster row must declare isolation");
  }

  if (member?.sessionId) {
    reasons.push(`${member.name} is already bound to ${member.sessionId}; a spawn reserves an unbound member`);
  }

  if (reasons.length > 0) {
    return { ok: false, reasons };
  }

  const bootstrap = bootstrapFor({ teamId, name: member.name, role: member.role, ...(member.setup && { setup: member.setup }) });

  if (surface === "desktop") {
    return { ok: true, instruction: desktopInstruction({ member, bootstrap, ...(worktree && { worktree }) }), bootstrap };
  }

  const args = [member.host === "claude" ? "--name" : "-n", member.name, "-p", bootstrap];

  if (member.host === "claude" && worktree) {
    args.push("--worktree", worktree);
  }

  if (permission) {
    args.push("--permission-mode", permission);
  }

  for (const setting of settings) {
    args.push("--settings", setting);
  }

  return { ok: true, command: host.binary, args, bootstrap };
}

/**
 * Why a spawn may not produce this reviewer, or null.
 *
 * A reviewer is always a new session, and it cannot hold the step it would review:
 * the auditor is not the author. The record is the only place that knows who holds
 * what, so the check reads it rather than the roster's role.
 *
 * @param {{ record: object, member: object, step: string }} options
 * @returns {string|null}
 */
export function reviewRefusal({ record, member, step }) {
  const holder = record?.members?.find((entry) => entry.assignment?.step === step);

  if (holder?.name === member?.name) {
    return `${holder.name} holds ${step}; a reviewer must be a session that never held the step`;
  }

  if (entryIsBound(record, member)) {
    return `${member?.name} is already a bound session; a reviewer is spawned as a new one`;
  }

  return null;
}

/** Whether a member already carries a native session. */
function entryIsBound(record, member) {
  return record?.members?.some((entry) => entry.name === member?.name && typeof entry.sessionId === "string");
}

/**
 * The instruction a person follows when the worker starts in a desktop app.
 *
 * The app has no argv: it starts a session with its own function, and the worker
 * joins by tool call. The instruction names both, and the bootstrap is the text
 * to paste, so the app path is a procedure rather than a guess.
 *
 * @param {{ member: object, bootstrap: string, worktree?: string }} options
 * @returns {string}
 */
export function desktopInstruction({ member, bootstrap, worktree }) {
  return [
    `Start a new ${member.host} session in the desktop app${worktree ? ` on the worktree at ${worktree}` : ""}.`,
    `Name it "${member.name}" and paste this bootstrap:`,
    "",
    bootstrap,
    "",
    "The session joins with a tool call; nothing is started from this terminal.",
  ].join("\n");
}

/**
 * The nudge a lead sends when it shares a host with a member: the item id, and
 * nothing the member could mistake for an instruction.
 *
 * @param {{ record: object, member: object, itemId: string }} options
 * @returns {string} the nudge, or "" when the hosts differ
 */
export function deliverNudge({ record, member, itemId }) {
  return record?.lead?.host === member?.host ? `intercom item ${itemId} is ready; read the ledger` : "";
}
