/**
 * @module core/agents/peer-message
 *
 * One peer session, rendered for the sidecar: the state the peer's own adapter
 * proves, what proved it, the batch it belongs to, and the two instructions the
 * caller's host offers - one delivery, one idle notice.
 *
 * The screen never guesses a host. A host with an adapter is asked; a host with
 * a citation row and no adapter gets that row, marked as not exercised, and the
 * outbox it falls back to (WS6-T5).
 *
 * @see module:core/agents/peers - the adapters this screen asks
 */

import { readTurn } from "../session/_turns.js";
import { CHANNELS, OUTBOX } from "./_intercom-hosts.js";
import { adapterFor, defaultAdapterRegistry } from "./peers/index.js";

/**
 * The delivery line for one peer.
 *
 * A model executor carries exact text, so asking for it is free. A `server`
 * executor sends when it is called, so the screen must not call it: printing
 * the instruction here would deliver the placeholder below to the peer.
 *
 * @param {object} adapter
 * @param {object} session
 * @returns {string}
 */
function deliveryLine(adapter, session) {
  const capability = adapter.capabilities().deliver;

  if (capability.executor === "model") {
    return adapter.deliver(session, { text: "<your verdict>" }).instruction ?? "unsupported on this host";
  }

  if (capability.executor === "server") {
    return `the server sends it through \`${adapter.host}\`; reading this screen delivers nothing`;
  }

  return capability.reason ?? "unsupported on this host";
}

/** The lines a peer with no adapter gets: its citation, and the fallback. */
function unsupportedScreen(name, host) {
  const channel = CHANNELS[(host ?? "").toLowerCase()];
  const cited = channel ? `- row: \`${channel.send}\` sends, \`${channel.peers}\` discovers (${channel.source})` : "- row: none, this host has no documented channel";

  return [
    `# Peer: ${name}`,
    "",
    `- host: \`${host ?? "unknown"}\``,
    "- state: `unsupported`, this build has no adapter for that host",
    `${cited} - not exercised`,
    `- fallback: \`${OUTBOX}\`, one line per message; say that you used it`,
  ].join("\n");
}

/**
 * The screen for one peer session.
 *
 * @param {string} name
 * @param {string|{ home?: string, host?: string, projectDir?: string, registry?: object }} [options] - a string is the legacy home, which means pi
 * @returns {Promise<string>} Markdown
 */
export async function peerScreen(name, options = {}) {
  const { home, host = "pi", projectDir, registry } = typeof options === "string" ? { home: options } : options;
  const adapter = adapterFor(registry ?? defaultAdapterRegistry({ ...(home && { home }) }), host);

  if (!adapter) {
    return unsupportedScreen(name, host);
  }

  const found = await adapter.discover({ name, ...(projectDir && { projectDir }) });

  if (found.status === "none") {
    return [
      `# Peer: ${name}`,
      "",
      `- host: \`${adapter.host}\``,
      "- state: no session carries that name in this project",
      `- looked in: the sessions of \`${adapter.host}\` under this project`,
    ].join("\n");
  }

  if (found.status === "ambiguous") {
    const names = found.candidates.map((candidate) => `\`${candidate.sessionId}\``).join(", ");

    return [`# Peer: ${name}`, "", `- host: \`${adapter.host}\``, "- state: two sessions answer to that name, so nothing is guessed", `- candidates: ${names}`].join("\n");
  }

  const session = found.session;
  const state = await adapter.observe({ projectDir, sessionId: session.sessionId, ...(session.file && { file: session.file }) });
  const record = projectDir === undefined ? null : readTurn(projectDir, session.sessionId);
  const prompt = session.prompts?.at(-1) ?? session.lastTurn?.prompt ?? "none";
  const turn = session.lastText ?? session.lastTurn?.answer ?? "none";
  // A Codex session carries no name; the session id is the one label it has.
  const label = session.name || session.sessionId;

  return [
    `# Peer: ${label}`,
    "",
    `- host: \`${adapter.host}\``,
    `- state: \`${state.state}\` (proof: \`${state.proof}\`)`,
    ...(state.batchId ? [`- batch: \`${state.batchId}\``] : []),
    ...(record?.commit ? [`- commit: \`${record.commit}\``] : []),
    `- last prompt: ${prompt === "none" ? "none" : `\`${prompt.split("\n", 1)[0].slice(0, 120)}\``}`,
    `- last turn: ${turn === "none" ? "none" : `\`${turn.split("\n", 1)[0].slice(0, 120)}\``}`,
    `- deliver: ${deliveryLine(adapter, session)}`,
    `- wake: ${adapter.wake().instruction ?? "unsupported on this host"}`,
    `- transcript: ${session.file ? `\`${String(session.file).replace(process.env.HOME ?? "", "~")}\`` : "none"}`,
  ].join("\n");
}
