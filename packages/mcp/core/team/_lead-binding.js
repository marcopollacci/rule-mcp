/** @module core/team/lead-binding - bind the reserved lead from a real native join */
import { bindingRefusal } from "./_team-state.js";
import { readTeam, writeTeam } from "./_team-store.js";

/** Bind once, preserve the selected host, and refuse a different native session. */
export function bindLead({ repository, teamId, host, runtime = "local", sessionId }) {
  const record = readTeam(repository, teamId);

  if (!record) {
    return { ok: false, reason: `no team called "${teamId}" is recorded for this repository` };
  }

  const refusal = bindingRefusal(record.lead, { host, runtime, sessionId });

  if (refusal !== null) {
    return { ok: false, reason: refusal };
  }

  const lead = { ...record.lead, host, runtime, sessionId, state: "active", boundAt: Date.now() };

  return { ok: true, record: writeTeam(repository, { ...record, lead }) };
}
