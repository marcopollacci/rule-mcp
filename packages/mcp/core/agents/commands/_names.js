/** @module core/agents/commands/names - the canonical command order */

import { listPrompts } from "@mcp/prompts/index.js";

/** The router command, pinned first in every agent's command list. */
export const ROUTER_COMMAND = "rule";

/** General auto-detecting check workflow (ADR 098; kept by ADR 108). */
export const CHECK_COMMAND = "rule-check";

/** Deterministic guardrail fixer for the changed files. */
export const FIX_COMMAND = "rule-fix";

/** Advance the plan step a request names, or the one a resumed session takes. */
export const NEXT_COMMAND = "rule-next";

/** One screen of project state: version, decisions, plans, tree, CI, last handoff. */
export const STATE_COMMAND = "rule-state";

/** One persona operation, spelled out: audit, review or plan. */
export const PLANNING_COMMAND = "rule-planning";

/** A persona that orchestrates a peer session, one at a time. */
export const SIDECAR_COMMAND = "rule-sidecar";

/** A persona that leads a team over the intercom paradigm. */
export const LEAD_COMMAND = "rule-lead";

/** A persona that works as one team member over the intercom paradigm. */
export const TEAM_COMMAND = "rule-team";

/**
 * Canonical command order: the router first, then all prompt names and
 * `/rule-check`, sorted locale-alphabetically. This is the single ordering used
 * everywhere commands are enumerated (installers, docs, help output).
 *
 * ADR 108: no `/rule-area-*-check` siblings; area check intent lives on the
 * parent via keyword intercept. `/rule-check` remains.
 *
 * @returns {string[]}
 */
export function commandNames() {
  const prompts = listPrompts()
    .map((p) => p.name)
    .filter((name) => name !== ROUTER_COMMAND)
    .sort((a, b) => a.localeCompare(b));

  const rest = [...prompts, CHECK_COMMAND, FIX_COMMAND, NEXT_COMMAND, STATE_COMMAND, PLANNING_COMMAND, SIDECAR_COMMAND, TEAM_COMMAND].sort((a, b) => a.localeCompare(b));

  return [ROUTER_COMMAND, ...rest];
}
