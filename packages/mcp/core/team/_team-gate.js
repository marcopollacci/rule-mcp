/**
 * @module core/team/team-gate
 *
 * The one question the plan tools ask a team: may this step be ticked yet
 * (WS6-T7 of the intercom team plan).
 *
 * A step a team member holds is ticked only when its assignment is `ready`, which
 * means a verdict passed and nothing changed after it. Any other state, assigned or
 * submitted or revoked, answers with the state, so the lead learns what is missing
 * instead of discovering it at integration.
 */

import { teamRecords, writeTeam } from "./_team-store.js";

/**
 * Why a step may not be ticked, or null when the team allows it.
 *
 * @param {{ repository: string, step: string }} options
 * @returns {string|null}
 */
export function teamStepRefusal({ repository, step }) {
  for (const record of teamRecords(repository)) {
    const holder = record.members.find((member) => member.assignment?.step === step);

    if (!holder) {
      continue;
    }

    const state = holder.assignment.state;

    if (state !== "ready") {
      return `${step} is held by ${holder.name} in team ${record.id} and its state is ${state}: tick it after the verdict passed and the integration ran`;
    }
  }

  return null;
}

/**
 * Close the items a ticked step carried, so nothing stays owed forever.
 *
 * Only the completion is written here: the item was acknowledged by the member,
 * the step was submitted by it, and the lead ticked it against evidence. Marking
 * the items `completed` is the last of the four states, not a shortcut past them.
 *
 * @param {{ repository: string, step: string, now?: number }} options
 * @returns {{ closed: number }}
 */
export function completeItemsFor({ repository, step, now = Date.now() }) {
  let closed = 0;

  for (const record of teamRecords(repository)) {
    const holder = record.members.find((member) => member.assignment?.step === step);

    if (!holder) {
      continue;
    }

    const members = record.members.map((member) => {
      if (member.name !== holder.name) {
        return member;
      }

      const items = (member.items ?? []).map((entry) => {
        if (entry.step !== undefined && entry.step !== step) {
          return entry;
        }

        closed += 1;

        return { ...entry, state: "completed", completedAt: now };
      });

      return { ...member, items, assignment: { ...member.assignment, state: "completed" }, updatedAt: now };
    });

    writeTeam(repository, { ...record, members }, { now });
  }

  return { closed };
}
