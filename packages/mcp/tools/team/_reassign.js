/**
 * @module tools/team/reassign
 *
 * Moving one step to another member, once (WS7-T6 and T7 of the intercom team
 * plan).
 *
 * The generation is what distinguishes a current assignment from the one it
 * replaced. The replaced member's assignment is revoked, so a submission from it is
 * refused, and the new one carries a note of what the first worker touched so the
 * lead can reconcile the two. A second reassignment of the same step is refused:
 * at that point the answer is a person, not another move.
 */

import { readTeam, writeTeam } from "../../core/team/index.js";
import { leadRefusal } from "./_assign.js";

/**
 * Move one step from a stale member to another, once (WS7-T6 and T7).
 *
 * The generation is what distinguishes a current assignment from the one it
 * replaced. The replaced member's assignment is revoked, so a submission from it is
 * refused, and the new one carries a note of what the first worker touched so the
 * lead can reconcile the two. A second reassignment of the same step is refused:
 * at that point the answer is a person, not another move.
 *
 * @param {{ repository: string, teamId: string, caller: string, member: string, to: string }} options
 * @returns {{ ok: true, record: object }|{ ok: false, reason: string }}
 */
export function reassignStep({ repository, teamId, caller, member, to }) {
  const record = readTeam(repository, teamId);
  const refusal = leadRefusal(record, "reassign", caller);

  if (refusal !== null) {
    return { ok: false, reason: refusal };
  }

  const from = record.members.find((entry) => entry.name === member);
  const target = record.members.find((entry) => entry.name === to);

  if (!from?.assignment) {
    return { ok: false, reason: `${member} holds no step to reassign` };
  }

  if (!target) {
    return { ok: false, reason: `team ${teamId} has no member named "${to}"` };
  }

  if ((from.assignment.generation ?? 1) > 1) {
    return { ok: false, reason: `${from.assignment.step} was already reassigned once; ask the person instead of moving it again` };
  }

  const generation = (from.assignment.generation ?? 1) + 1;
  const carried = {
    from: member,
    step: from.assignment.step,
    plan: from.assignment.plan,
    changed: from.assignment.changed ?? [],
    ...(from.assignment.verdict && { verdict: from.assignment.verdict }),
  };

  const members = record.members.map((entry) => {
    if (entry.name === member) {
      return { ...entry, assignment: { ...entry.assignment, state: "revoked", revokedAt: Date.now(), reassignedTo: to }, updatedAt: Date.now() };
    }

    return entry.name === to ? { ...entry, assignment: { ...from.assignment, state: "open", generation, carried, by: caller, at: Date.now() }, updatedAt: Date.now() } : entry;
  });

  return { ok: true, record: writeTeam(repository, { ...record, members }) };
}
