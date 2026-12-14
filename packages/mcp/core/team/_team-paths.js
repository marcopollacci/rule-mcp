/**
 * @module core/team/team-paths
 *
 * Which role owns one path. A prefix names a directory, a glob is delegated to
 * `path.matchesGlob`, and two claims are reported rather than resolved: a path
 * with two owners is a team-file mistake, and a guess would hide it.
 */

import { isAbsolute, matchesGlob } from "node:path";

/**
 * Whether a repository-relative path sits under one prefix.
 *
 * A prefix ending in `/` names a directory; any other prefix matches the path
 * exactly or as a directory of its own. A glob is delegated to
 * `path.matchesGlob`, which every supported Node ships.
 *
 * @param {string} path repository-relative, forward separators
 * @param {string} prefix
 * @returns {boolean}
 */
export function underPrefix(path, prefix) {
  if (prefix === ".") {
    return path !== "" && !isAbsolute(path) && !path.includes("\\") && !path.split("/").includes("..");
  }

  if (prefix.includes("*")) {
    return matchesGlob(path, prefix);
  }

  const normalized = prefix.endsWith("/") ? prefix.slice(0, -1) : prefix;

  return path === normalized || path.startsWith(`${normalized}/`);
}

/**
 * The role that owns one path, or null when no role claims it.
 *
 * Two roles claiming one path is a team-file mistake, so the caller gets both
 * candidates instead of a silent first match.
 *
 * @param {object} document
 * @param {string} path repository-relative
 * @returns {{ role: string }|{ roles: string[] }}
 */
export function roleForPath(document, path) {
  const roles = Object.entries(document?.roles ?? {})
    .filter(([, prefixes]) => prefixes.some((prefix) => underPrefix(path, prefix)))
    .map(([role]) => role)
    .sort();

  if (roles.length === 1) {
    return { role: roles[0] };
  }

  return { roles };
}
