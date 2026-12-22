/**
 * @module tools/team/assign
 *
 * Assignment over the team record (WS2 of the intercom team plan).
 *
 * One open step goes to one member, and the record keeps the plan, the step id,
 * the member and the member's path prefixes. A second assignment to a member who
 * already holds a step is refused, because two steps in one head is the failure
 * the team exists to prevent.
 *
 * Only the lead may assign, reassign or close. Everyone else gets a refusal that
 * names the lead, so a worker knows who to ask instead of trying again.
 */

import { item, readTeam, writeTeam } from "../../core/team/index.js";

export { reassignStep } from "./_reassign.js";
export { hardEdgeRefusal, proposeRole } from "./_plan-gates.js";

/** The actions one team tool call may name. */
export const TEAM_ACTIONS = /** @type {const} */ (["setup", "create", "join", "assign", "submit", "spawn", "verdict", "reassign", "acknowledge", "close"]);

/** The actions only the lead session may call. */
export const LEAD_ACTIONS = /** @type {const} */ (["assign", "reassign", "close"]);

/**
 * Record a worker's submission: the evidence path, the commit, the changed paths.
 *
 * @param {{ repository: string, teamId: string, caller: string, member: string, evidence: string, commit?: string, changed?: string[] }} options
 * @returns {{ ok: true, record: object }|{ ok: false, reason: string }}
 */
export function submitStep({ repository, teamId, caller, member, evidence, commit, changed = [] }) {
  const record = readTeam(repository, teamId);
  const target = record?.members.find((entry) => entry.name === member);

  if (!record) {
    return { ok: false, reason: `no team called "${teamId}" is recorded for this repository` };
  }

  if (!target) {
    return { ok: false, reason: `team ${teamId} has no member named "${member}"` };
  }

  if (target.sessionId !== caller) {
    return { ok: false, reason: `${member} is bound to ${target.sessionId ?? "no session"}; a submission comes from that session, not ${caller}` };
  }

  if (!target.assignment || target.assignment.state === "submitted") {
    return { ok: false, reason: `${member} holds no open step to submit` };
  }

  if (target.assignment.state === "revoked") {
    return { ok: false, reason: `${member}'s ${target.assignment.step} was reassigned to ${target.assignment.reassignedTo}; this submission belongs to a revoked generation` };
  }

  const members = record.members.map((entry) =>
    entry.name === member
      ? { ...entry, assignment: { ...entry.assignment, state: "submitted", evidence, ...(commit && { commit }), changed, submittedAt: Date.now() }, updatedAt: Date.now() }
      : entry,
  );

  return { ok: true, record: writeTeam(repository, { ...record, members }) };
}

/** Whether a member already holds an open step. */
export function holdsStep(member) {
  return member?.assignment?.state === "open" || member?.assignment?.state === "submitted";
}

/**
 * Assign one open step to one member.
 *
 * @param {{ repository: string, teamId: string, caller: string, member: string, plan: string, step: string, prefixes?: string[] }} options
 * @returns {{ ok: true, record: object }|{ ok: false, reason: string }}
 */
export function assignStep({ repository, teamId, caller, member, plan, step, prefixes = [] }) {
  const record = readTeam(repository, teamId);

  if (!record) {
    return { ok: false, reason: `no team called "${teamId}" is recorded for this repository` };
  }

  if (!record.lead.sessionId || caller !== record.lead.sessionId) {
    return { ok: false, reason: `only the lead session (${record.lead.sessionId}) may assign; this call comes from ${caller}` };
  }

  const target = record.members.find((entry) => entry.name === member);

  if (!target) {
    return { ok: false, reason: `team ${teamId} has no member named "${member}"` };
  }

  if (holdsStep(target)) {
    return { ok: false, reason: `${member} already holds ${target.assignment.step} from ${target.assignment.plan}; reassign that one first` };
  }

  const assigned = {
    ...record,
    members: record.members.map((entry) =>
      entry.name === member
        ? {
            ...entry,
            assignment: { plan, step, prefixes, by: caller, at: Date.now(), state: "open" },
            // The item is what the UserPromptSubmit hook injects: an assignment
            // that lives only in `assignment` is one the member never reads.
            items: [
              ...(entry.items ?? []).filter((existing) => existing.id !== step),
              item({ id: step, kind: "assignment", text: `assigned ${step} in ${plan}`, from: caller, plan, step }),
            ],
            updatedAt: Date.now(),
          }
        : entry,
    ),
  };

  return { ok: true, record: writeTeam(repository, assigned) };
}

/**
 * The refusal a caller who is not the lead gets, or null when the call may run.
 *
 * @param {object|null} record
 * @param {string} action
 * @param {string} caller
 * @returns {string|null}
 */
export function leadRefusal(record, action, caller) {
  if (!LEAD_ACTIONS.includes(action)) {
    return null;
  }

  if (!record) {
    return "no team is recorded here, so there is no lead to ask";
  }

  return record.lead.sessionId && caller === record.lead.sessionId
    ? null
    : `only the lead session (${record.lead.sessionId ?? "not joined"}) may ${action}; this call comes from ${caller}`;
}
