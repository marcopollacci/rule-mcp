/**
 * @module core/agents/peer-message
 *
 * One peer session, rendered for the sidecar: the state the transcript proves,
 * the last prompt the chat was given, and the last thing it answered.
 *
 * The state is `unknown` unless a tool call is demonstrably unanswered.
 * Printing `idle` would be the lie that made two chats work at once: a session
 * waiting for a person looks exactly like a session that finished.
 */

import { findPeer, peerState } from "./_peer.js";

/**
 * One peer session, as the sidecar needs it: what the transcript proves, what
 * the chat was last asked, and what it answered.
 *
 * The state is `unknown` unless a tool call is demonstrably unanswered. Printing
 * `idle` here would be the lie that made two chats work at once: a session
 * waiting for a person looks exactly like a session that finished.
 *
 * @param {string} name
 * @param {string} [home]
 * @returns {string} Markdown
 */
export function peerScreen(name, home) {
  const session = findPeer(name, home === undefined ? {} : { home });

  if (!session) {
    return [`# Peer: ${name}`, "", "- state: no session carries that name", "- looked in: `~/.pi/agent/sessions`"].join("\n");
  }

  const state = peerState(session);
  const prompt = session.prompts.at(-1) ?? "none";

  return [
    `# Peer: ${session.name}`,
    "",
    `- state: \`${state}\`${state === "working" ? " (a tool call is unanswered, so it is inside a tool)" : " (the transcript cannot prove it is idle)"}`,
    `- last prompt: ${prompt === "none" ? "none" : `\`${prompt.split("\n", 1)[0].slice(0, 120)}\``}`,
    `- last turn: ${session.lastText === "" ? "none" : `\`${session.lastText.split("\n", 1)[0].slice(0, 120)}\``}`,
    `- transcript: \`${session.file.replace(process.env.HOME ?? "", "~")}\``,
  ].join("\n");
}
