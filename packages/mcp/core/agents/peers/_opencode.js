/**
 * @module core/agents/peers/opencode
 *
 * The OpenCode adapter over its local API (WS11). Discovery reads the session
 * list, excludes a subagent by `parentID`, and prefers the claim marker a roster
 * writes into `metadata.intercom.chat` over a generated title.
 *
 * Observation comes from the runtime's own timestamps: `time.busy` and
 * `time.idle` are facts the process reports, which is why the proof is `hook`
 * rather than an inference from a file.
 *
 * A claim is check-then-create: the caller chooses the id, the adapter asks the
 * runtime whether it already exists, and only then creates it. The same id on a
 * retry therefore returns the existing session instead of forking a second one,
 * and a create the runtime refuses is followed by one read before it is called a
 * failure.
 *
 * A permission request is read and handed back to the caller, never answered
 * here. `--auto` is an owner policy on the runtime, and an adapter that approved
 * on the owner's behalf would be the thing this design exists to avoid.
 */

import { capabilityRows, observed, unsupportedCapability } from "./_contract.js";
import { createOpencodeApi } from "./_opencode-api.js";

/** The claim marker a roster writes into metadata. */
export const CLAIM = "intercom";

/** One session row, reduced to what the contract answers with. */
function sessionOf(row) {
  return {
    sessionId: row.id,
    name: row.title ?? "",
    projectDir: row.location?.directory ?? "",
    claim: row.metadata?.[CLAIM]?.chat ?? null,
    busy: Number(row.time?.busy ?? 0) > Number(row.time?.idle ?? 0),
    outcome: row.outcome ?? null,
    parent: row.parentID ?? null,
  };
}

/** The capability rows this host reports. */
const CAPABILITIES = capabilityRows({
  discover: "server",
  pull: unsupportedCapability("opencode documents no prompt hook and no turn-end hook"),
  observe: "server",
  deliver: "server",
  wake: unsupportedCapability("nothing watches an OpenCode session for idleness"),
  activate: "server",
  interrupt: "server",
});

/**
 * The OpenCode adapter.
 *
 * @param {{ baseUrl: string, password?: string, api?: object }} options
 * @returns {object} an adapter that satisfies the contract
 */

export function createOpencodeAdapter({ baseUrl, password, api = baseUrl === undefined ? null : createOpencodeApi({ baseUrl, password }) } = {}) {
  if (api === null) {
    throw new Error("the OpenCode adapter needs the server URL the runtime reports, because no default exists");
  }

  const claimed = async (name, projectDir) => {
    const listing = await api.sessions({ directory: projectDir, limit: 50 });
    const rows = (listing.data?.data ?? []).map(sessionOf).filter((session) => session.parent === null);

    return rows.filter((session) => session.claim === name || session.name === name);
  };

  return {
    host: "opencode",
    async discover({ name, projectDir } = {}) {
      const hits = await claimed(String(name ?? "").trim(), projectDir);

      if (hits.length === 1) {
        return { status: "found", session: hits[0] };
      }

      if (hits.length > 1) {
        return { status: "ambiguous", candidates: hits };
      }

      return { status: "none", reason: `no top-level session in this project claims "${name}"` };
    },
    async observe({ sessionId } = {}) {
      if (sessionId === undefined) {
        return observed("unknown", "none", { lastTurn: null });
      }

      const answer = await api.session(sessionId);

      if (!answer.ok) {
        return observed("unknown", "none", { lastTurn: null });
      }

      const session = sessionOf(answer.data?.data ?? answer.data ?? {});

      return observed(session.busy ? "working" : "idle", "hook", { lastTurn: null });
    },
    deliver(session, item) {
      // The runtime validates the id shape: a bare item id is a 400, so the
      // prompt id is `msg_` plus the item id and stays idempotent per item.
      const run = api.prompt({ sessionId: session?.sessionId, id: `msg_${item?.id}`, text: item?.text, delivery: "queue", resume: false });

      return { executor: "server", run: () => run };
    },
    interrupt(session) {
      return { executor: "server", run: () => api.interrupt(session?.sessionId) };
    },
    permission(session) {
      return { executor: "server", run: () => api.permissions(session?.sessionId) };
    },
    async claim({ id, title, projectDir, role, peer } = {}) {
      const existing = await api.session(id);

      if (existing.ok) {
        return { ok: true, created: false, sessionId: id, claim: sessionOf(existing.data?.data ?? existing.data ?? {}) };
      }

      const created = await api.create({ id, title, directory: projectDir, metadata: { [CLAIM]: { chat: title, role, peer } } });
      const answered = await api.session(id);

      return answered.ok
        ? { ok: true, created: created.ok, sessionId: id, claim: sessionOf(answered.data?.data ?? answered.data ?? {}) }
        : { ok: false, reason: created.ok ? "the runtime accepted the create and does not list the session" : (created.data?.error ?? "the runtime refused the claim") };
    },
    wake() {
      return unsupportedCapability("OpenCode documents no idle notice; a queued prompt waits for the session's own run");
    },
    capabilities() {
      return CAPABILITIES;
    },
  };
}
