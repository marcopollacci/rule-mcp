/** The version gate of a rule: `since: { node: 15 }` names what its fix needs. */

/**
 * Why a rule does not apply to this project, or "" when it does.
 *
 * Only a version the project states can excuse it; an unknown one is checked.
 *
 * @param {Record<string, number>|undefined} since - the lowest majors the rule needs
 * @param {Record<string, number>|undefined} versions - the majors the project runs on
 * @returns {string}
 */
export function belowSince(since = {}, versions = {}) {
  const gap = Object.entries(since).find(([name, major]) => versions[name] < major);

  return gap ? `Needs ${gap[0]} ${gap[1]}, the project allows ${versions[gap[0]]}, skipping` : "";
}
