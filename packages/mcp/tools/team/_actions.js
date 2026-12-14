/**
 * @module tools/team/actions
 *
 * One team action, dispatched, so the tool registration stays a schema and a call.
 * Every branch answers text and a failure flag, and every action the contract names
 * has an implementation behind it.
 */

import { acknowledgeItems, closeTeam, createTeam, readTeam, spawnPlan, teamSetup } from "../../core/team/index.js";
import { assignStep, leadRefusal, submitStep, TEAM_ACTIONS } from "./_assign.js";
import { reassignStep } from "./_reassign.js";
import { createAnswer, spawnAnswer } from "./_answers.js";
import { verdictAnswer } from "./_verdict-answer.js";
import { configuredPrefixes, hardEdgeRefusal, proposeRole } from "./_plan-gates.js";
import { joinAnswer } from "./_join.js";

/**
 * Run one action.
 *
 * @param {object} arguments_ the tool arguments
 * @returns {{ text: string, isError: boolean }}
 */
export function runTeamAction(arguments_) {
  const repository = arguments_.repository ?? ".";
  const fail = (text) => ({ text, isError: true });
  const explicitRepository = typeof arguments_.repository === "string" && arguments_.repository.trim() !== "";

  if (!TEAM_ACTIONS.includes(arguments_.action)) {
    return fail(`${arguments_.action} is not a team action`);
  }

  if (["setup", "create"].includes(arguments_.action) && !explicitRepository) {
    return fail(`${arguments_.action} needs an explicit repository; the server cwd is never used`);
  }

  if (arguments_.action === "setup") {
    const result = teamSetup(arguments_);

    return { text: JSON.stringify(result, null, 2), isError: !result.ok };
  }

  if (arguments_.action === "reassign") {
    const moved = reassignStep({ repository, teamId: arguments_.teamId, caller: arguments_.caller ?? "", member: arguments_.member ?? "", to: arguments_.to ?? "" });

    return moved.ok ? { text: `${arguments_.member}'s step moved to ${arguments_.to}, keeping a note of what it touched.`, isError: false } : fail(moved.reason);
  }

  if (arguments_.action === "create") {
    if (!arguments_.lead || !arguments_.teamId) {
      return fail("create needs a teamId and the lead's host, runtime and sessionId");
    }

    const record = createTeam({ repository, id: arguments_.teamId, lead: arguments_.lead, members: arguments_.members ?? [] });

    return { text: createAnswer(record), isError: false };
  }

  if (arguments_.action === "spawn") {
    const member = readTeam(repository, arguments_.teamId)?.members.find((entry) => entry.name === arguments_.member);
    const plan = spawnPlan({
      member,
      teamId: arguments_.teamId,
      ...(arguments_.worktree && { worktree: arguments_.worktree }),
      ...(arguments_.permission && { permission: arguments_.permission }),
      ...(arguments_.surface && { surface: arguments_.surface }),
    });

    if (!plan.ok) {
      return fail(plan.reasons.join("; "));
    }

    return { text: spawnAnswer(plan), isError: false };
  }

  if (arguments_.action === "join") {
    return joinAnswer(arguments_);
  }

  if (arguments_.action === "submit") {
    const submitted = submitStep({
      repository,
      teamId: arguments_.teamId,
      caller: arguments_.caller ?? "",
      member: arguments_.member ?? "",
      evidence: arguments_.evidence ?? "",
      ...(arguments_.commit && { commit: arguments_.commit }),
      changed: arguments_.changed ?? [],
    });

    return submitted.ok ? { text: `${arguments_.member} submitted ${arguments_.evidence}.`, isError: false } : fail(submitted.reason);
  }

  if (arguments_.action === "verdict") {
    return verdictAnswer({ repository, arguments_ });
  }

  if (arguments_.action === "acknowledge") {
    const acknowledged = acknowledgeItems({ repository, teamId: arguments_.teamId, caller: arguments_.caller ?? "", ids: arguments_.ids ?? [] });

    return acknowledged.ok ? { text: `${acknowledged.acknowledged.join(", ")} acknowledged.`, isError: false } : fail(acknowledged.reason);
  }

  const record = readTeam(repository, arguments_.teamId);

  if (arguments_.action === "close") {
    const refusal = leadRefusal(record, "close", arguments_.caller);

    if (refusal !== null) {
      return fail(refusal);
    }

    closeTeam({ repository, teamId: arguments_.teamId });

    return { text: `Team ${arguments_.teamId} closed.`, isError: false };
  }

  const gate = hardEdgeRefusal({ repository, plan: arguments_.plan ?? "" });

  if (gate !== null) {
    return fail(gate);
  }

  const proposal = arguments_.planPath === undefined ? null : proposeRole({ repository, planPath: arguments_.planPath, step: arguments_.step ?? "" });
  const assigned = assignStep({
    repository,
    teamId: arguments_.teamId,
    caller: arguments_.caller ?? "",
    member: arguments_.member ?? "",
    plan: arguments_.plan ?? "",
    step: arguments_.step ?? "",
    prefixes: arguments_.prefixes ?? configuredPrefixes({ repository, role: record?.members.find((entry) => entry.name === arguments_.member)?.role }),
  });

  if (!assigned.ok) {
    return fail(assigned.reason);
  }

  return {
    text: `${arguments_.member} holds ${arguments_.step} from ${arguments_.plan}.${proposal === null ? " No role is proposed: the step names no path, or two roles claim it." : ` Role proposed from the step text: ${proposal}.`}`,
    isError: false,
  };
}
