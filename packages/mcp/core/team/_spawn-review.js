/**
 * @module core/team/spawn-review
 *
 * Whether a spawn may produce a given reviewer (WS5 of the intercom team plan).
 */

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
 * Why this member's worktree branch may not be integrated now, or null.
 *
 * ADR 258, the integration rule: the lead merges one worker branch at a time and
 * runs the project gates after each merge. The record is the only ordering fact
 * available, so readiness is the gate and a second ready branch is refused by
 * name.
 *
 * @param {{ record: object, member: object, gates?: string[] }} options
 * @returns {string|null}
 */
export function integrationRefusal({ record, member, gates } = {}) {
  const target = member;
  const name = target?.name ?? "this member";

  if (target?.isolation !== "worktree" || !target?.worktree) {
    return `${name} is not a worktree worker; there is no branch to merge, only a shared directory`;
  }

  if (target.assignment?.state !== "ready") {
    return `${name} holds no ready step; a branch is integrated only after its verdict passed`;
  }

  const other = (record?.members ?? []).find((entry) => entry.name !== target.name && entry.assignment?.state === "ready");

  if (other) {
    return `${other.name} also holds a ready branch; merge one branch at a time and run the gates first`;
  }

  if (!Array.isArray(gates) || gates.length === 0) {
    return "no gate named; the merge runs the project gates after each merge";
  }

  return null;
}
