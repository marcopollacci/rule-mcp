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
