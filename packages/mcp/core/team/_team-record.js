/**
 * @module core/team/team-record
 *
 * The team record: one file under `team/` in the state directory that names the
 * lead, the repository, the worktree and the members (WS1-T5 to T8 of the
 * intercom team plan).
 *
 * The record is a file rather than a process because a lead, a worker and an
 * MCP connection are three different lifetimes. A member is `reserved` before its
 * process starts, `active` once its native session is bound, and `ended` only
 * when an explicit event said so; a record nobody refreshed reads `unknown`.
 *
 * The repository root is part of the key, so two teams on one machine never share
 * a file, and the worktree is a field rather than an assumption: a member in a
 * worktree and a member in the main tree are not interchangeable.
 */

import { rmSync } from "node:fs";

import { sessionProjectDir } from "../agents/transcripts/_sessions.js";
import { repositoryRoot } from "../session/_repository-root.js";
import { bindingRefusal, memberState, sharedTreeRefusal } from "./_team-state.js";
import { readTeam, teamFile, writeTeam } from "./_team-store.js";

/**
 * Create a team, with every member reserved before any process exists.
 *
 * @param {{ repository: string, id: string, lead: object, worktree?: string, members?: object[] }} options
 * @returns {object} the record written
 */
export function createTeam({ repository, id, lead, worktree, members = [] }) {
  if (typeof repository !== "string" || repository.trim() === "" || typeof id !== "string" || id.trim() === "") {
    throw new Error("a team needs a repository and an id");
  }

  const reserved = members.map((member) => {
    const refusal = sharedTreeRefusal(member);

    if (refusal !== null) {
      throw new Error(refusal);
    }

    return {
      name: String(member.name ?? "").trim(),
      role: String(member.role ?? "").trim(),
      host: String(member.host ?? "").trim(),
      runtime: String(member.runtime ?? "local").trim(),
      sessionId: null,
      worktree: member.worktree ?? worktree ?? null,
      isolation: member.isolation,
      permission: member.permission ?? null,
      state: "reserved",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  });

  return writeTeam(repository, { version: 1, id, repository, worktree: worktree ?? null, lead, members: reserved, createdAt: Date.now() });
}

/** Replace one member by name and write the record back. */
function withMember(repository, teamId, name, change) {
  const record = readTeam(repository, teamId);
  const index = record?.members.findIndex((member) => member.name === name) ?? -1;

  if (index === -1) {
    return { ok: false, reason: `team ${teamId} has no member named "${name}"` };
  }

  const members = record.members.map((member, position) => (position === index ? change(member) : member));

  return { ok: true, record: writeTeam(repository, { ...record, members }) };
}

/**
 * Bind a member to the native session its host reports.
 *
 * @param {{ repository: string, teamId: string, name: string, host: string, runtime?: string, sessionId: string, worktree?: string }} options
 * @returns {{ ok: true, record: object }|{ ok: false, reason: string }}
 */
export function bindMember({ repository, teamId, name, host, runtime = "local", sessionId, worktree }) {
  return withMember(repository, teamId, name, (member) => {
    const refusal = bindingRefusal(member, { host, runtime, sessionId });

    if (refusal !== null) {
      throw new Error(refusal);
    }

    // A native session belongs to the project its own transcript names: a join
    // from another project is a different team's session, not this one.
    const own = sessionProjectDir({ agent: String(host).toLowerCase(), sessionId });

    if (own !== undefined && repositoryRoot(own) !== repositoryRoot(repository)) {
      throw new Error(`session ${sessionId} belongs to ${own}, not ${repository}; a member joins only inside its own project`);
    }

    return {
      ...member,
      host: String(host).toLowerCase(),
      runtime: String(runtime).toLowerCase(),
      sessionId,
      ...(worktree !== undefined && { worktree }),
      state: "active",
      boundAt: Date.now(),
      updatedAt: Date.now(),
    };
  });
}

/**
 * Mark a member ended. Only an explicit event or a verified exit calls this.
 *
 * @param {{ repository: string, teamId: string, name: string }} options
 * @returns {{ ok: true, record: object }|{ ok: false, reason: string }}
 */
export function endMember({ repository, teamId, name }) {
  return withMember(repository, teamId, name, (member) => ({ ...member, state: "ended", endedAt: Date.now(), updatedAt: Date.now() }));
}

/**
 * Every member with the state its own record proves.
 *
 * @param {object} record
 * @param {number} [now]
 * @returns {object[]}
 */
export function memberStates(record, now = Date.now()) {
  return (record?.members ?? []).map((member) => ({ name: member.name, role: member.role, ...memberState(member, now) }));
}

/**
 * Close a team: its record is removed, and nothing else is touched.
 *
 * @param {{ repository: string, teamId: string }} options
 * @returns {{ ok: true }}
 */
export function closeTeam({ repository, teamId }) {
  rmSync(teamFile(repository, teamId), { force: true });

  return { ok: true };
}

export { MEMBER_STATES } from "./_team-state.js";
export { readTeam, teamDir, teamFile, writeTeam } from "./_team-store.js";
