/**
 * @module core/team/perimeter
 *
 * The write perimeter: which member is writing, and whether the path is inside
 * the prefixes its assignment named (WS3 of the intercom team plan).
 *
 * The check runs inside the guard subcommand that already runs before a write, so
 * no second process starts. It answers `allow` or `ask`: this repository asks a
 * person, it never blocks, and a session that belongs to no team is untouched.
 *
 * Two limits are stated rather than hidden. A shell command can write anywhere,
 * which is why worktree isolation exists. And a member is found by the
 * `session_id` the hook payload carries: no record means no perimeter, at the
 * cost of one directory read.
 */

import { relative, sep } from "node:path";

import { underPrefix } from "./_team-paths.js";
import { teamRecords } from "./_team-store.js";

/** The team a session belongs to, as a member or as the lead, or null. */
export function teamOfSession(repository, sessionId) {
  for (const record of teamRecords(repository)) {
    if (record.lead?.sessionId === sessionId) {
      return { record, member: null, lead: true };
    }

    const member = record.members?.find((entry) => entry.sessionId === sessionId);

    if (member) {
      return { record, member, lead: false };
    }
  }

  return null;
}

/**
 * The verdict for one write.
 *
 * @param {{ found: object|null, file: string, root: string }} options
 * @returns {{ decision: "allow"|"ask", reason: string }}
 */
export function perimeterVerdict({ found, file, root }) {
  if (found === null) {
    return { decision: "allow", reason: "this session belongs to no team, so no perimeter applies" };
  }

  const { record, member, lead } = found;
  const path = relative(root, file).split(sep).join("/");

  if (lead) {
    const held = record.members.find((entry) => (entry.assignment?.prefixes ?? []).some((prefix) => underPrefix(path, prefix)));

    return held
      ? { decision: "ask", reason: `the lead writes ${path}, which ${held.name} holds for ${held.assignment.step}; ask that member instead of doing its step` }
      : { decision: "allow", reason: "the lead writes outside every member's prefixes" };
  }

  const assignment = member.assignment;

  if (!assignment) {
    return { decision: "ask", reason: `${member.name} writes with no assignment; ask the lead ${record.lead.sessionId} for a step and its prefixes` };
  }

  if (assignment.state === "revoked") {
    return { decision: "ask", reason: `${member.name}'s ${assignment.step} was reassigned to ${assignment.reassignedTo}; a write now belongs to that member` };
  }

  const prefixes = assignment.prefixes ?? [];
  const inside = prefixes.filter((prefix) => underPrefix(path, prefix));

  if (inside.length > 0) {
    return { decision: "allow", reason: `${path} is inside ${inside[0]}` };
  }

  return {
    decision: "ask",
    reason: `${member.name} writes ${path}, outside the prefixes of ${assignment.step} (${prefixes.join(", ") || "none declared"}); ask the lead ${record.lead.sessionId} before writing`,
  };
}
