/** @module core/team/setup-validation - validate interview answers before writing either record */
import { statSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { activeRoles } from "../review/roles/index.js";
import { teamProblems } from "./_team-file.js";
import { sharedTreeRefusal } from "./_team-state.js";
import { SPAWN } from "./_spawn.js";

const nonempty = (value) => typeof value === "string" && value.trim() !== "";
const supportedHost = (host) => Object.hasOwn(SPAWN, host);

/** Validate team identity, members, role ownership and declared worktree directories. */
export function setupProblems({ repository, teamId, lead, roles, members }) {
  const problems = teamProblems({ version: 1, roles, members }, new Set(activeRoles().map(({ id }) => id)));
  const names = new Set();

  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/u.test(teamId ?? "")) {
    problems.push("teamId must start with a letter or digit and use at most 64 letters, digits, dots, underscores or hyphens");
  }

  if (!supportedHost(lead?.host) || !nonempty(lead?.runtime)) {
    problems.push("the lead needs a supported host and runtime");
  }

  if (!Array.isArray(members) || members.length === 0) {
    problems.push("select at least one member");
  }

  for (const [role, prefixes] of Object.entries(roles ?? {})) {
    for (const prefix of Array.isArray(prefixes) ? prefixes : []) {
      if (typeof prefix !== "string" || isAbsolute(prefix) || prefix.includes("\\") || (prefix !== "." && prefix.split("/").some((part) => part === ".." || part === "."))) {
        problems.push(`${role} needs project-relative path prefixes without traversal`);
      }
    }
  }

  for (const member of members ?? []) {
    const name = member.name?.trim();

    if (names.has(name)) {
      problems.push(`duplicate member name: ${member.name}`);
    }

    names.add(name);

    if (!supportedHost(member.host) || (member.runtime !== undefined && !nonempty(member.runtime))) {
      problems.push(`${member.name} needs a supported host and runtime`);
    }

    if (!Array.isArray(roles?.[member.role]) || roles[member.role].length === 0) {
      problems.push(`${member.name} needs writable path prefixes for ${member.role}`);
    }

    const shared = sharedTreeRefusal(member);

    if (shared !== null) {
      problems.push(shared);
    }

    if (member.isolation === "worktree") {
      try {
        if (!nonempty(member.worktree) || !statSync(resolve(repository, member.worktree)).isDirectory()) {
          problems.push(`${member.name} needs an existing worktree directory`);
        }
      } catch {
        problems.push(`${member.name} needs an existing worktree directory`);
      }
    }
  }

  return problems;
}
