/**
 * @module core/agents/peers/opencode-api
 *
 * The OpenCode local API, as the five calls the adapter needs (WS11-T2 to T7 of
 * the intercom adapters plan).
 *
 * The shapes were read from OpenCode 2.4.5 on this machine on 2026-12-07: a
 * session row carries `id`, `title`, `location.directory`, `time.created`,
 * `time.updated`, `time.busy`, `time.idle` and `outcome`, and `parentID` marks a
 * subagent. `GET /api/session/active` answers `{ "data": { "<id>": { "type": "running" } } }`.
 *
 * `fetch` is a seam, so a fake server stands in for the runtime and no test
 * needs a live session. A 409 is not an error of the caller: it means the prompt
 * id is already in use, which is how a retry is refused instead of duplicated.
 *
 * There is no default base URL. The background service picks its port at start,
 * and `opencode api --server <url>` targets another one, so the caller supplies
 * the URL it read from its own runtime instead of this module guessing one.
 */

/** The decoded body, or null when the server answered with something else. */
async function jsonOrNull(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** One request, decoded, with the status kept so a caller can read a 409. */
async function call(fetchImpl, baseUrl, path, { method = "GET", body, headers } = {}) {
  const response = await fetchImpl(`${baseUrl}${path}`, {
    method,
    ...(headers !== undefined && { headers }),
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

  return { status: response.status, ok: response.ok, data: await jsonOrNull(response) };
}

/** The query string for one session listing, or "". */
function listing({ directory, search, limit } = {}) {
  const params = new URLSearchParams();

  if (directory !== undefined) {
    params.set("directory", directory);
  }

  if (search !== undefined) {
    params.set("search", search);
  }

  if (limit !== undefined) {
    params.set("limit", String(limit));
  }

  const query = params.toString();

  return query === "" ? "/api/session" : `/api/session?${query}`;
}

/**
 * A client over one OpenCode API.
 *
 * @param {{ baseUrl: string, fetch?: typeof fetch }} options
 * @returns {object} the calls the adapter needs
 */
export function createOpencodeApi({ baseUrl, password, fetch: fetchImpl = fetch } = {}) {
  const auth = password ? { authorization: `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}` } : {};
  const request = (path, options = {}) =>
    call(fetchImpl, baseUrl, path, { ...options, headers: { ...auth, ...(options.body !== undefined && { "content-type": "application/json" }) } });

  return {
    sessions: (query) => request(listing(query)),
    active: () => request("/api/session/active"),
    session: (id) => request(`/api/session/${encodeURIComponent(id)}`),
    create: ({ id, title, directory, metadata }) => request("/api/session", { method: "POST", body: { id, title, location: { directory }, metadata } }),
    prompt: ({ sessionId, id, text, delivery = "queue", resume = false }) =>
      request(`/api/session/${encodeURIComponent(sessionId)}/prompt`, { method: "POST", body: { id, text, delivery, resume } }),
    interrupt: (sessionId) => request(`/api/session/${encodeURIComponent(sessionId)}/interrupt`, { method: "POST", body: {} }),
    permissions: (sessionId) => request(`/api/session/${encodeURIComponent(sessionId)}/permission`),
  };
}
