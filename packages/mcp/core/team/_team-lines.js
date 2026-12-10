/**
 * @module cli/commands/team-lines
 *
 * The two lines the team screen prints for a member and for one of its items.
 * Kept apart so the screen and its tests read one shape.
 */

import { memberState } from "./_team-state.js";
import { owedBy } from "./_team-items.js";

/**
 * One member, with the state its record proves and the step it holds.
 *
 * @param {object} member
 * @param {number} [now]
 * @returns {string}
 */
export function rowFor(member, now = Date.now()) {
  const state = memberState(member, now);
  const held = member.assignment ? `${member.assignment.step} from ${member.assignment.plan}` : "no step";
  const scope = member.worktree ? ` at ${member.worktree}` : "";

  return `- ${member.name} (${member.role}, ${member.host}): \`${state.state}\`, ${held}${scope}`;
}

/**
 * One owed item, with its age and whether the window has passed.
 *
 * @param {object} member the member that holds the item
 * @param {object} entry
 * @param {number} [now]
 * @returns {string}
 */
export function itemLineFor(member, entry, now = Date.now()) {
  const owed = owedBy({ ...member, items: [entry] }, now)[0];

  return owed === undefined ? "" : `  - ${entry.id} (${entry.kind}): \`${entry.state}\`${owed.undelivered ? `, undelivered for ${Math.round(owed.age / 60_000)} min` : ""}`;
}
