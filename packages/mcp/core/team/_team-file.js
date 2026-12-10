/**
 * @module core/team/team-file
 *
 * The team file: `.context/team.json`, read the way `core/adr-policy` reads
 * `.context/adr.json` (WS1 of the intercom team plan).
 *
 * It answers two questions and nothing else. Which role owns a path, so a write
 * outside a worker's perimeter is a refusal rather than a conversation. And who
 * is on the team, so a session can be a member before it does any work.
 *
 * A role id that the persona catalog does not ship is refused with the reason:
 * a team file that names a role nobody runs is a roster of strangers. Isolation
 * has no default, so an entry without one is refused instead of guessed.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, parse as parsePath, relative, sep } from "node:path";

/** The file a project keeps its team in, relative to the repository root. */
export const TEAM_FILE = join(".context", "team.json");

/** The isolation modes a member may declare. There is no default. */
export const ISOLATION = /** @type {const} */ (["worktree", "shared"]);

/** Everything a team file must state, and what counts as valid. */
const REQUIRED = ["version", "roles"];

/** Walk from `start` to the filesystem root looking for `.context/team.json`. */
export function findTeamFile(start) {
  let dir = start;

  for (;;) {
    const candidate = join(dir, TEAM_FILE);

    if (existsSync(candidate)) {
      return candidate;
    }

    const parent = dirname(dir);

    if (parent === dir || parsePath(dir).root === dir) {
      return null;
    }

    dir = parent;
  }
}

/** One path, relative to the repository, with forward separators. */
export function relativePath(root, file) {
  return relative(root, file).split(sep).join("/");
}

/**
 * The problems that make a team file unusable, empty when it is complete.
 *
 * @param {object} document
 * @param {Set<string>} knownRoles role ids the persona catalog ships
 * @returns {string[]}
 */
export function teamProblems(document, knownRoles) {
  if (!document || typeof document !== "object") {
    return ["not an object"];
  }

  const problems = [];

  for (const field of REQUIRED) {
    if (document[field] === undefined) {
      problems.push(`${field} is required`);
    }
  }

  if (document.roles !== undefined && (typeof document.roles !== "object" || Array.isArray(document.roles))) {
    problems.push("roles must be an object that maps a role id to its path prefixes");
  }

  for (const [role, prefixes] of Object.entries(document.roles ?? {})) {
    if (!knownRoles.has(role)) {
      problems.push(`role "${role}" is not in the persona catalog`);
    }

    if (!Array.isArray(prefixes) || prefixes.some((prefix) => typeof prefix !== "string" || prefix.trim() === "")) {
      problems.push(`role "${role}" must map to a list of non-empty path prefixes`);
    }
  }

  for (const member of document.members ?? []) {
    if (typeof member?.name !== "string" || member.name.trim() === "") {
      problems.push("every member needs a name");
    }

    if (!knownRoles.has(member?.role)) {
      problems.push(`member "${member?.name}" names an unknown role "${member?.role}"`);
    }

    if (!ISOLATION.includes(member?.isolation)) {
      problems.push(`member "${member?.name}" must declare isolation: ${ISOLATION.join(" or ")}`);
    }
  }

  return problems;
}

/**
 * Read and validate one team file.
 *
 * @param {string} file
 * @param {Set<string>} knownRoles
 * @returns {{ ok: true, document: object, root: string }|{ ok: false, problems: string[] }}
 */
export function readTeamFile(file, knownRoles) {
  let document;

  try {
    document = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    return { ok: false, problems: [`the file cannot be read: ${error.message}`] };
  }

  const problems = teamProblems(document, knownRoles);

  return problems.length === 0 ? { ok: true, document, root: dirname(dirname(file)) } : { ok: false, problems };
}
