/**
 * @module cli/guard/turns
 *
 * The turn-ledger subcommands: `permission-request`, `stop` and `session-end`
 * (WS4 of the adapters plan, WS4 of the team plan, WS7-T3).
 *
 * `stop` may continue a member's turn when the ledger still owes it an item, and
 * that is the one exception to "a hook here never blocks". `stop_hook_active` is
 * the loop guard: a turn this hook already continued answers pass-through.
 */

import { recordTurn } from "../../core/session/_turns.js";
import { projectDirOf, sessionIdOf } from "../../core/session/_identity.js";
import { pullContinuation } from "../../core/team/index.js";
import { encodeLifecycleAnswer } from "./_encode.js";

/**
 * Record one ledger event and write the hook answer.
 *
 * @param {"permission-request"|"stop"|"session-end"} kind
 * @param {object} payload the hook payload
 * @param {(text: string) => void} write
 */
export function handleTurn(kind, payload, write) {
  recordTurn(kind, payload);

  const continuation =
    kind === "stop" ? pullContinuation({ repository: projectDirOf(payload) ?? "", sessionId: sessionIdOf(payload), stopHookActive: payload?.stop_hook_active === true }) : null;

  write(JSON.stringify(encodeLifecycleAnswer(kind, continuation ?? {}, payload)));
}
