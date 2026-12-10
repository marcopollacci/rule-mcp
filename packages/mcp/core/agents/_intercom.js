/**
 * @module core/agents/intercom
 *
 * How each harness lets two chats talk to each other, and what to do when it
 * has no channel.
 *
 * `/rule-sidecar` is the one command whose whole value depends on a mechanism
 * the repository does not own: a persona that never talks to the peer is a
 * persona talking to itself. Each harness solves it differently, so the table
 * below is the single place that states which tool a host has. The body no
 * longer repeats it: it asks `rule_tool_state` and follows what that prints
 * (WS6-T4), and the peer screen reads this table for a host with no adapter.
 *
 * The two native channels are documented by their owners:
 *
 * - pi: `@pixu1980/pi-intercom` adds `intercom_peers` and `intercom_send`.
 * - Claude Code: `ListAgents` finds the live sessions and `SendMessage` reaches
 *   one; a session can also be asked for one notice when it next goes idle,
 *   which is the turn token this command wants (Claude Code v2.1.236 or later).
 * - opencode: its server API lists sessions and agents, so a sidecar drives the
 *   peer through that instead of a chat tool. No Devin row: its API is not
 *   documented in this repository yet, and a row that guesses is worse than a
 *   host in the fallback list.
 *
 * The shared protocol to watch is ACP (Agent Client Protocol): Devin documents a
 * live endpoint for it (`wss://api.devin.ai/acp/live`), Zed speaks it to external
 * agents, and a second pass can add one ACP row that covers several hosts
 * instead of one mechanism per product. It is a note, not a row, because no
 * chat-level send has been verified over it here.
 *
 * A harness with no chat-level channel is not a dead end: the first sidecar run
 * in this repository coordinated through a file before any tool existed, and
 * that path still works.
 *
 * @see module:core/agents/commands/bodies-sidecar - the body that carries this
 */

import { CHANNELS } from "./_intercom-hosts.js";

/**
 * The channel a host has, or null when it has none.
 *
 * @param {string} hostId
 * @returns {{ kind: "chat"|"api", peers: string, send: string, note: string }|null}
 */
export function intercomFor(hostId) {
  return CHANNELS[(hostId ?? "").toLowerCase()] ?? null;
}

/**
 * The hosts whose documentation was opened, and what it said about a channel.
 *
 * A row in {@link CHANNELS} needs a page that loaded and names the mechanism. A
 * host here either documents no inter-session messaging or could not be reached
 * from the machine that ran the search, and both answers are recorded instead of
 * guessed: the fallback list is where a host without a channel belongs, and a
 * second pass starts from this map rather than from the same dead ends.
 *
 * @type {Record<string, { source: string, found: string }>}
 */

export { LOOKED_AT, CHANNELS, OUTBOX } from "./_intercom-hosts.js";
