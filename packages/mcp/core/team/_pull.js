/**
 * @module core/team/pull
 *
 * Pull delivery: a member reads its own ledger at the prompt and at the turn end
 * (WS4-T3 to T5 of the intercom team plan).
 *
 * The host pulls, never the server: `UserPromptSubmit` injects the owed items as
 * context, and `Stop` may continue a member's turn when an item is still owed.
 * Both go through the team record, and an injected item moves to `delivered`, so a
 * second prompt does not repeat it.
 *
 * WS13-T3: Copilot has no prompt hook, so sessionStart pulls too, and a stop
 * boundary blocks at most {@link MAX_CONTINUATION_BLOCKS} times before
 * passing through. An acknowledgment resets the counter.
 *
 * A session in no team gets nothing here. That keeps the adapters plan's rule
 * intact for everyone else: no hook added there blocks a turn.
 */

import { acknowledge, injectionFor, markDelivered, owedBy } from "./_team-items.js";
import { writeTeam } from "./_team-record.js";
import { teamOfSession } from "./_perimeter.js";

/** How many turns a stop boundary may continue before it passes through (WS13-T3). */
export const MAX_CONTINUATION_BLOCKS = 8;

/**
 * The context one prompt should carry, and the record after it.
 *
 * @param {{ repository: string, sessionId?: string, now?: number }} options
 * @returns {string} the context, or "" when the session owes nothing
 */
export function pullContext({ repository, sessionId, now = Date.now() }) {
  const found = teamOfSession(repository, sessionId);
  const owed = found?.member ? owedBy(found.member, now).filter((entry) => entry.state === "pending") : [];

  if (owed.length === 0) {
    return "";
  }

  const members = found.record.members.map((entry) => (entry.name === found.member.name ? markDelivered(entry, now) : entry));

  writeTeam(repository, { ...found.record, members }, { now });

  return injectionFor(owed);
}

/**
 * The continuation a member's turn end may ask for, or null.
 *
 * `stop_hook_active` is the loop guard the host sets on a turn this hook already
 * continued: with it set, the answer is pass-through, so one item cannot keep a
 * session awake.
 *
 * @param {{ repository: string, sessionId?: string, stopHookActive?: boolean, now?: number }} options
 * @returns {{ decision: "block", reason: string }|null}
 */
export function pullContinuation({ repository, sessionId, stopHookActive = false, now = Date.now() }) {
  if (stopHookActive) {
    return null;
  }

  const found = teamOfSession(repository, sessionId);
  const owed = found?.member ? owedBy(found.member, now) : [];

  if (owed.length === 0) {
    return null;
  }

  const blocks = Number(found.member.continuations ?? 0);

  if (blocks >= MAX_CONTINUATION_BLOCKS) {
    return null;
  }

  const members = found.record.members.map((entry) => (entry.name === found.member.name ? { ...entry, continuations: blocks + 1 } : entry));

  writeTeam(repository, { ...found.record, members }, { now });

  return { decision: "block", reason: `${owed[0].id} is still owed (${owed[0].kind}): read the ledger item and acknowledge it before the turn ends.` };
}

/**
 * Acknowledge one or more items as the member bound to the calling session.
 *
 * The acknowledgment is the member's own statement that it read the ledger: the
 * lead cannot make it, and a session bound to nobody has no item to acknowledge.
 * Reading the injection is not the acknowledgment, which is why this is a call.
 *
 * @param {{ repository: string, teamId: string, caller: string, ids?: string[], now?: number }} options
 * @returns {{ ok: true, record: object, acknowledged: string[] }|{ ok: false, reason: string }}
 */
export function acknowledgeItems({ repository, teamId, caller, ids = [], now = Date.now() }) {
  const found = teamOfSession(repository, caller);

  if (found === null) {
    return { ok: false, reason: `session ${caller} is not bound to a member of a team in this repository` };
  }

  if (found.record.id !== teamId) {
    return { ok: false, reason: `session ${caller} belongs to team ${found.record.id}, not ${teamId}` };
  }

  const wanted = ids.filter((id) => typeof id === "string" && id.trim() !== "");

  if (wanted.length === 0) {
    return { ok: false, reason: "acknowledge needs the item ids the injection named" };
  }

  let member = found.member;

  for (const id of wanted) {
    const result = acknowledge(member, id, now);

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    member = result.member;
  }

  const members = found.record.members.map((entry) => (entry.name === member.name ? { ...member, continuations: 0 } : entry));

  return { ok: true, record: writeTeam(repository, { ...found.record, members }, { now }), acknowledged: wanted };
}
