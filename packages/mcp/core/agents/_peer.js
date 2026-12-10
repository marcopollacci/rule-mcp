/**
 * @module core/agents/peer
 *
 * The other chat, found by the name the person gave it.
 *
 * `/rule-sidecar` orchestrates a peer session, and everything it does depends on
 * three answers: which file is that session, what did it just finish, and is it
 * working now. The reading itself moved behind the pi adapter in
 * {@link module:core/agents/peers/pi} (WS2 of the intercom adapters plan): one
 * host, one module, one answer. These exports stay until WS6 moves their last
 * caller, so the sidecar screen keeps working while the contract is adopted.
 *
 * @see module:core/agents/peers/pi - the adapter these exports delegate to
 * @see module:core/agents/intercom - the channel the message travels on
 */

import { rows } from "./_peer-rows.js";
import { stateFromRows } from "./peers/_pi-state.js";
import { createPiAdapter } from "./peers/_pi.js";

/**
 * The session the person named, newest first, or nothing when no file carries it.
 *
 * Names are compared trimmed and case-insensitively: a person types a chat name
 * into a prompt, and a case difference is not a different chat. A caller that
 * knows its project passes `projectDir` and gets the scoped answer; without it,
 * the legacy behavior of "newest file wins" remains.
 *
 * @param {string} name
 * @param {{ home?: string, root?: string, projectDir?: string }} [options]
 * @returns {{ file: string, name: string, prompts: string[], lastRole: string, lastText: string, updatedAt: string }|null}
 */
export function findPeer(name, { home, root, projectDir } = {}) {
  const adapter = createPiAdapter({ ...(home && { home }), ...(root && { root }) });
  const result = adapter.discover({ name, ...(projectDir && { projectDir }) });

  return result.status === "found" ? result.session : null;
}

/**
 * What the transcript can prove about the peer's state.
 *
 * One thing is provable: a tool call whose id has no result. Two open calls are
 * still one `working`, and a result for one call never closes the other. A chat
 * waiting for a person and a chat that finished a turn look identical in this
 * file, so everything else is `unknown` - the state that makes the sidecar ask
 * instead of assume.
 *
 * @param {{ file: string }|null} session
 * @returns {"working"|"unknown"}
 */
export function peerState(session) {
  if (!session) {
    return "unknown";
  }

  return stateFromRows(rows(session.file));
}

export { PI_SESSIONS } from "./peers/_pi-session.js";
export { readSession } from "./_peer-session.js";
