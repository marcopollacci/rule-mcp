/**
 * @module tools/team/plan-gates
 *
 * The two questions a step asks before it can be assigned: which role its own text
 * points at, and whether the plan's HARD edges are met (WS2-T5 and T6 of the
 * intercom team plan).
 *
 * Both answer `null` rather than a guess. A step whose paths two roles claim, a
 * step that names no path, and a plan the graph cannot place all propose nothing,
 * because an assignment nobody can defend is worse than no assignment.
 */

import { readFileSync } from "node:fs";

import { activeRoles } from "../../core/review/roles/index.js";
import { findTeamFile, readTeamFile, roleForPath } from "../../core/team/index.js";
import { dependencyState, readPlans, retiredPlans } from "../handon/_plan-graph-read.js";
import { matchStep } from "../next/_step-scan.js";

/** Use the saved role scope when an assignment does not name a narrower scope. */
export function configuredPrefixes({ repository, role }) {
  const file = findTeamFile(repository);
  const loaded = file === null ? { ok: false } : readTeamFile(file, new Set(activeRoles().map(({ id }) => id)));

  return loaded.ok ? (loaded.document.roles[role] ?? []) : [];
}

/**
 * The role a step's own text points at, or null when nothing points.
 *
 * A step names paths; the team file says which role owns each. One role for every
 * named path is a proposal, and no role, or two, proposes nothing: a guess would
 * become an assignment nobody can defend.
 *
 * @param {{ repository: string, planPath: string, step: string }} options
 * @returns {string|null}
 */
export function proposeRole({ repository, planPath, step }) {
  const teamFile = findTeamFile(repository);
  const known = new Set(activeRoles().map((role) => role.id));
  const loaded = teamFile === null ? { ok: false } : readTeamFile(teamFile, known);

  if (!loaded.ok) {
    return null;
  }

  let line;

  try {
    line = matchStep(readFileSync(planPath, "utf8"), step)?.step ?? "";
  } catch {
    return null;
  }

  const paths = [...line.matchAll(/[\w@.-]+(?:\/[\w@.-]+)+/gu)].map((match) => match[0].replace(/[.,]$/u, ""));

  if (paths.length === 0) {
    return null;
  }

  const roles = new Set(paths.map((path) => roleForPath(loaded.document, path)));

  return roles.size === 1 && [...roles][0].role !== undefined ? [...roles][0].role : null;
}

/**
 * The HARD dependency a plan waits for, or null when it may start.
 *
 * @param {{ repository: string, plan: string }} options
 * @returns {string|null}
 */
export function hardEdgeRefusal({ repository, plan }) {
  const plans = readPlans(repository);
  const wanted = [...plans.values()].find((entry) => entry.id === plan || entry.path.endsWith(`${plan}.md`));

  if (wanted === undefined) {
    return null;
  }

  const unmet = wanted.edges.filter((edge) => edge.kind === "HARD" && dependencyState(edge.id, plans, retiredPlans(repository)) !== "met");

  return unmet.length === 0 ? null : `plan ${wanted.id} waits for ${unmet.map((edge) => edge.id).join(", ")}: a HARD edge that is not met yields no step`;
}
