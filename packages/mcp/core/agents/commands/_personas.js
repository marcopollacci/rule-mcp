/** @module core/agents/commands/personas - persona command target and body */

import { STE100_WRITING_LINE } from "../../directive/_ste100.js";
import { DEVELOPMENT_PLAN_SHAPE_GUIDE } from "../../plans/_shape.js";
import { PLAN_INTENT_KEYWORDS_LIST, REVIEW_INTENT_KEYWORDS_LIST, activeRoles, parsePersonaCommand } from "../../review/roles/index.js";

/**
 * A persona command's target: which role it runs. The operation is no longer
 * part of the name; the request decides it (ADR 112).
 *
 * @param {string} name
 * @returns {{ role: string, roleName: string }|null} null for non-persona commands
 */
export function personaTarget(name) {
  const parsed = parsePersonaCommand(name);

  if (!parsed) {
    return null;
  }

  const role = activeRoles().find((entry) => entry.id === parsed.roleId);

  if (role) {
    return { role: role.id, roleName: role.role };
  }

  return null;
}

/**
 * Body for `/rule-planning`: the persona trio, in one run.
 *
 * Positional: the persona, then the prompt. The three operations are fixed and run
 * in order, because the ladder is the point: an audit that nobody reviews is a
 * report, and a plan without either is a guess.
 *
 * @param {Array<{ id: string, role: string }>} roles
 * @returns {string}
 */
export function personaPlanningBody(roles = []) {
  return [
    "Run the persona trio on one persona: audit, then review, then plan: $ARGUMENTS",
    "",
    "Read two positional arguments from `$ARGUMENTS`.",
    `1. \`persona\`: a role id. Known personas: ${roles.map((entry) => entry.id).join(", ")}.`,
    "2. `prompt`: everything after the first space, passed through unchanged as `topic`. That text is this run's",
    "   scope; with none, the scope is the whole project, and you say so.",
    "",
    "The role is more than a name. Its lenses decide what you look at, and its evidence skills are the source of",
    "truth for what you may claim: never invent APIs, files, dependencies, commands or requirements that the",
    "evidence does not contain.",
    "",
    "Three operations, in this order, as three calls. Run all three; never merge them into one answer.",
    "- `audit`: call `rule_tool_plan` with `role=<persona>`, `operation=audit` and `topic`. Report what the lenses find.",
    "- `review`: same call with `operation=review`, read against the audit you just wrote. Find the disagreement.",
    "- `plan`: same call with `operation=plan`, built from the review. Steps, evidence per step, one owner each.",
    "",
    "Each call sees the previous answer, and a refusal stops the run: report the refusal instead of guessing past",
    "it. The persona of this run does not change the session persona: that is `/rule-persona`.",
    "",
    "Measure rather than assume, and quote the command and its output for every number you report.",
    "",
    "4. Call `rule_tool_impersonation` with the same `role`, the findings and, when a prompt was given, that text as",
    "   `scope`: it refreshes the trio bookkeeping (headers, tables, statuses) and leaves findings outside the scope",
    "   untouched. Fill in the evidence, the finding wording and the steps.",
    "5. If a decision belongs to the user, stop and ask instead of guessing.",
    `6. ${STE100_WRITING_LINE}`,
    `7. ${DEVELOPMENT_PLAN_SHAPE_GUIDE}`,
    "8. Responses are compressed automatically by the server: keep it factual and free of filler.",
    "9. Finish by proposing a conventional commit with a mandatory scope for the documents this run wrote, e.g.",
    `   \`docs(${"$"}{persona}): plan\`.`,
  ].join("\n");
}

/**
 * Body for a persona command: it routes through the tools, not a hand-written
 * recap. The depth of the run is read from `$ARGUMENTS` with the same whole-token
 * intent the prompt resolver uses (ADR 112): a plan ask runs the audit, the
 * review and the plan; a review ask runs the audit and the review; anything
 * else runs the audit alone. `rule_tool_plan` hands back the operation contract;
 * `rule_tool_impersonation` does the trio bookkeeping.
 *
 * @param {{ role: string, roleName: string }} target
 * @returns {string}
 */
export function personaBody(target) {
  return [
    `Audit, review and plan as a ${target.roleName}: $ARGUMENTS`,
    "",
    "Depth intent: decide the operation from the request before doing anything else, matching whole tokens",
    "case-insensitively.",
    `- A request that names a plan (${PLAN_INTENT_KEYWORDS_LIST}) runs \`operation=plan\`: audit, then review, then plan.`,
    `- Otherwise, a request that names a review (${REVIEW_INTENT_KEYWORDS_LIST}) runs \`operation=review\`: audit, then review.`,
    "- Otherwise, run `operation=audit`: the audit only.",
    "",
    `1. Call \`rule_tool_plan\` with \`role=${target.role}\`, the \`operation\` you just decided and the request`,
    "   typed after this command passed through unchanged as `topic` - that text is this run's binding scope.",
    "   With no request after the command, omit topic and the scope is the whole project.",
    "2. Load the evidence skills the contract names and treat them as source of truth; never invent",
    "   APIs, files, dependencies, commands, or requirements not in the evidence.",
    "3. Perform the operation the contract describes and gather what it needs - measure rather",
    "   than assume, and quote commands and their output for every number.",
    `4. Call \`rule_tool_impersonation\` with \`role=${target.role}\`, the findings and, when a request was given,`,
    "   the same text as `scope` - it writes/refreshes the trio bookkeeping (headers, tables, statuses)",
    "   and leaves findings outside the scope untouched. Fill in the evidence, the finding wording and the steps.",
    "5. If a decision belongs to the user, stop and ask instead of guessing.",
    `6. ${STE100_WRITING_LINE}`,
    `7. ${DEVELOPMENT_PLAN_SHAPE_GUIDE}`,
    "8. Responses are compressed automatically by the server: keep it factual and free of filler.",
    "9. Finish by proposing a conventional commit with a mandatory scope for the documents this run",
    `   wrote, e.g. \`docs(${target.role}): audit\`.`,
  ].join("\n");
}

/**
 * Body for `/rule-persona`: impersonation for the rest of the session.
 *
 * @returns {string}
 */
export function personaImpersonationBody() {
  return [
    "Impersonate a persona for the rest of the session: $ARGUMENTS",
    "",
    "The argument is one role id, or `none` to stop. Nothing else: no audit, no review, no plan, no document",
    "edit. `/rule-planning` is the command that does the work.",
    "",
    "1. Call `rule_tool_impersonation` with `role=<the argument>`, `session=true`, `mode=persona` and `sessionId` set to this",
    "   session's id: on pi the extension injects it, and a direct call reads it from the `PI_SESSION_ID` shell",
    "   variable; on Claude, Codex and Copilot it is in the hook payload. Without `sessionId` the tool refuses",
    "   the switch: the persona record is always per session, never per project.",
    "   Pass `projectDir` as this session's folder. OpenCode supplies its native id through request metadata.",
    "   The MCP connection registers live presence. Discover impersonated peers with `rule_tool_state`, `peers=true` and `projectDir`.",
    "2. Report the answer in one line: from now on every prompt of this session carries the persona.",
    "3. Then stop. Do not start an audit because a persona was chosen.",
    "",
    "If the argument names no known role, list the personas the tool knows and ask which one, once.",
    "",
    "Nothing is written to the repository by this command, so there is no commit to propose.",
  ].join("\n");
}
