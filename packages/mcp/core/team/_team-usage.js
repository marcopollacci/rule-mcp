/**
 * @module core/team/team-usage
 *
 * What one member spent, read from the transcript its host already writes
 * (WS7-T4 of the intercom team plan).
 *
 * The readers in `core/agents/transcripts` tally a project, not a session, so a
 * host with two members produces one number for both. This module says that out
 * loud instead of printing the same figure twice as if it were per-member: a
 * lead reading a cost needs to know what the cost covers.
 */

import { AGENT_TRANSCRIPTS, readAgentUsage } from "../agents/transcripts/index.js";

/** Tokens as a reader scans them: exact under a thousand, one decimal above. */
const compact = (value) => (value >= 1000 ? `${Math.round(value / 100) / 10}k` : String(value));

/** Dollars as the transcripts carry them, with the cents that matter. */
const dollars = (value) => `$${value.toFixed(2)}`;

/**
 * The usage line for one member.
 *
 * @param {{ member: { host?: string, sessionId?: string|null }, projectDir: string, home?: string, hostCount?: Record<string, number> }} options
 * @returns {string}
 */
export function memberUsage({ member, projectDir, home, hostCount = {} }) {
  const host = String(member?.host ?? "").trim();

  if (typeof member?.sessionId !== "string") {
    return "usage: not bound to a session yet, so there is nothing to measure";
  }

  const entry = AGENT_TRANSCRIPTS.find((item) => item.agent === host);

  if (!entry) {
    return `usage: no transcript reader for ${host || "an unnamed host"}`;
  }

  if (!entry.read) {
    return `usage: no reader for ${host} - ${entry.reason}`;
  }

  const usage = readAgentUsage({ agent: host, projectDir, ...(home && { home }) });

  if (!usage || usage.apiCalls === 0) {
    return `usage: ${host} has no transcript for this project, so there is no spend to report`;
  }

  const shared = (hostCount[host] ?? 0) > 1;
  const parts = [`${usage.apiCalls} calls`, `${compact(usage.input)} in / ${compact(usage.output)} out`];

  if (usage.costUsd !== undefined) {
    parts.push(dollars(usage.costUsd));
  }

  parts.push(shared ? `${host}'s project tally, shared by ${hostCount[host]} members` : `${host}'s project tally`);

  return `usage: ${parts.join(", ")}`;
}
