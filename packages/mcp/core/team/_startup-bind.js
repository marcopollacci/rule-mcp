/**
 * @module core/team/startup-bind
 *
 * WS10-T1: bind a reserved member to the native session at the hook that fires
 * first for it, so the first protected action already reads a member instead of
 * an anonymous session.
 *
 * One reserved member of that host and runtime is the only case that binds: with
 * two candidates the record cannot say which process belongs to which row, and a
 * guess would bind the wrong member.
 */

import { sessionProjectDir } from "../agents/transcripts/_sessions.js";
import { repositoryRoot } from "../session/_repository-root.js";
import { bindMember } from "./_team-record.js";
import { teamRecords } from "./_team-store.js";

/**
 * Bind the reserved member this native session is, or nothing.
 *
 * @param {{ repository?: string, host?: string, runtime?: string, sessionId?: string }} binding
 * @returns {{ ok: boolean, record?: object, reason?: string }|null}
 */
export function startupBind({ repository, host, runtime = "local", sessionId } = {}) {
  const agent = String(host ?? "")
    .trim()
    .toLowerCase();
  const id = String(sessionId ?? "").trim();

  if (!repository || agent === "" || id === "") {
    return null;
  }

  const own = sessionProjectDir({ agent, sessionId: id });

  if (own !== undefined && repositoryRoot(own) !== repositoryRoot(repository)) {
    return { ok: false, reason: `session ${id} belongs to ${own}, not ${repository}; a member joins only inside its own project` };
  }

  for (const record of teamRecords(repository)) {
    const reserved = (record.members ?? []).filter(
      (member) =>
        member.state === "reserved" &&
        !member.sessionId &&
        String(member.host ?? "").toLowerCase() === agent &&
        String(member.runtime ?? "local").toLowerCase() === String(runtime).toLowerCase(),
    );

    if (reserved.length !== 1) {
      continue;
    }

    try {
      return bindMember({ repository, teamId: record.id, name: reserved[0].name, host: agent, runtime, sessionId: id });
    } catch (error) {
      return { ok: false, reason: error.message };
    }
  }

  return null;
}
