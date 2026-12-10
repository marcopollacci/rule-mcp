/**
 * @module core/agents/peers/client-host
 *
 * Which harness a client name names. The MCP handshake carries the client, not
 * the host, so the mapping is explicit and refuses to guess: an unknown name
 * answers undefined, and the caller keeps the project key instead of inventing
 * an adapter.
 *
 * @see module:server/client-info - where the name comes from
 */

/** The host ids this mapping knows, longest name first so `claude` beats `c`. */
const CLIENT_HOSTS = [
  ["claude", "claude"],
  ["copilot", "copilot"],
  ["codex", "codex"],
  ["opencode", "opencode"],
  ["cursor", "cursor"],
  ["gemini", "gemini"],
  ["pi", "pi"],
];

/**
 * The host id a client name names, or undefined.
 *
 * @param {string} [client] as name/version
 * @returns {string|undefined}
 */
export function hostFromClient(client) {
  const name = String(client ?? "").toLowerCase();

  return CLIENT_HOSTS.find(([needle]) => name.includes(needle))?.[1];
}
