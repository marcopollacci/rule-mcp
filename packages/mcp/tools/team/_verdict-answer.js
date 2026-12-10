/**
 * @module tools/team/verdict-answer
 *
 * The `verdict` action: hand one submitted step to a reviewer's decision and say
 * where the step went (WS6 of the intercom team plan).
 *
 * The branch lives beside the dispatcher rather than inside it, because the
 * verdict is the one action whose shape is shared with the sidecar body and a
 * reader looking for it should not have to read the whole dispatcher.
 */

import { recordVerdict } from "../../core/team/index.js";

/**
 * @param {{ repository: string, arguments_: object }} options
 * @returns {{ text: string, isError: boolean }}
 */
export function verdictAnswer({ repository, arguments_ }) {
  const recorded = recordVerdict({
    repository,
    teamId: arguments_.teamId,
    caller: arguments_.caller ?? "",
    member: arguments_.member ?? "",
    outcome: arguments_.outcome ?? "",
    gate: arguments_.gate ?? "",
    batchId: arguments_.batchId ?? "",
    next: arguments_.next ?? "",
    ...(arguments_.commit && { commit: arguments_.commit }),
  });

  return recorded.ok
    ? { text: `${arguments_.member}'s ${arguments_.step ?? "step"} is ${arguments_.outcome === "pass" ? "ready for the lead" : "back with its worker"}.`, isError: false }
    : { text: recorded.reason, isError: true };
}
