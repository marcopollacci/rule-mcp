/**
 * @module core/team/team-screen
 *
 * The team screen: one row per member, from the member's own adapter and from the
 * assignment record (WS7-T1, T2 and T5 of the intercom team plan).
 *
 * Two proofs are printed side by side because they answer different questions.
 * The adapter says what the host can prove about the session right now; the record
 * says what the member was given and where that stands. A record nobody refreshed
 * reads `unknown` with its age, never "free": silence has never meant a session is
 * available.
 */

import { adapterFor, defaultAdapterRegistry } from "../agents/peers/index.js";
import { itemLineFor } from "./_team-lines.js";
import { memberUsage } from "./_team-usage.js";
import { readTeam } from "./_team-record.js";
import { memberState } from "./_team-state.js";

/** The adapter's view of one bound member, or the record's reason for having none. */
function observedBy(adapter, member) {
  if (adapter === null) {
    return `no adapter for ${member.host}`;
  }

  if (typeof member.sessionId !== "string") {
    return "not bound to a session yet";
  }

  const state = adapter.observe({ sessionId: member.sessionId, ...(member.worktree && { projectDir: member.worktree }) });

  return `host says \`${state.state}\` (proof: \`${state.proof}\`)`;
}

/**
 * The screen for one team record.
 *
 * @param {{ repository: string, teamId: string, home?: string, now?: number }} options
 * @returns {string} Markdown
 */
export function teamScreen({ repository, teamId, home, now = Date.now() }) {
  const record = readTeam(repository, teamId);

  if (!record) {
    return [`# Team: ${teamId}`, "", "- state: no record carries that name in this repository"].join("\n");
  }

  const registry = defaultAdapterRegistry({ ...(home && { home }) });
  // The usage readers tally a project, so a host with two members shares one
  // number and the row says which host it belongs to (WS7-T4).
  const hostCount = record.members.reduce((counts, member) => ({ ...counts, [member.host]: (counts[member.host] ?? 0) + 1 }), {});
  const lines = [`# Team: ${record.id}`, "", `- lead: \`${record.lead.host}:${record.lead.sessionId}\``, `- repository: \`${record.repository}\``, ""];

  for (const member of record.members) {
    const state = memberState(member, now);
    const since = state.state === "unknown" ? `, no event for ${Math.round(state.age / 60_000)} min` : "";
    const step = member.assignment ? `${member.assignment.step} from \`${member.assignment.plan}\` (\`${member.assignment.state}\`)` : "no step";

    const usage = memberUsage({ member, projectDir: member.worktree ?? record.repository, ...(home && { home }), hostCount });

    lines.push(`- **${member.name}** (${member.role}, ${member.host}): \`${state.state}\`${since}; ${step}; ${observedBy(adapterFor(registry, member.host), member)}; ${usage}`);

    for (const entry of member.items ?? []) {
      const itemLine = itemLineFor(member, entry, now);

      if (itemLine !== "") {
        lines.push(itemLine);
      }
    }
  }

  return lines.join("\n");
}
