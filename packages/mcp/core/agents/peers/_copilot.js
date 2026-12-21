/**
 * @module core/agents/peers/copilot
 *
 * The Copilot CLI adapter, and the thinnest of the four because the host is
 * honest about what it does not offer (WS13-T6 and T7 of the intercom adapters
 * plan).
 *
 * Two answers exist and are used:
 *
 * - `observe` reads the turn ledger, which this repository's own hooks write:
 *   `sessionStart` starts a session, `agentStop` closes a turn, and both carry
 *   `sessionId` and `cwd`. Nothing else on this host can prove a state.
 * - `discover` answers `none` with the reason. Copilot keeps no live registry,
 *   and `copilot sessions` only imports a file, so a session is addressable only
 *   after a roster claims its UUID. Until that claim exists the honest answer is
 *   that the peer cannot be resolved.
 *
 * Three answers are `unsupported` on purpose. Delivery is pull-only through the
 * hooks (`sessionStart` injects context, `agentStop` can block with a reason);
 * that is the host's own mechanism, not a call this adapter can make. `wake`
 * needs an idle notice the CLI does not document. `activate` is the same pull,
 * reached at a turn boundary. `interrupt` would need an ACP client for a worker
 * the orchestrator spawned, which the plan keeps as its own capability.
 *
 * The ACP client in {@link module:core/agents/peers/acp} is the seam for that
 * last case, and it is exercised against a fake agent, not against Copilot.
 */

import { readTurn, turnState } from "../../session/_turns.js";
import { capabilityRows, observed, unsupportedCapability } from "./_contract.js";

/**
 * The Copilot adapter.
 *
 * @returns {object} an adapter that satisfies the contract
 */
export function createCopilotAdapter() {
  return {
    host: "copilot",
    discover() {
      return { status: "none", reason: "Copilot keeps no live registry; a roster claim on the session UUID is required before a peer can be resolved" };
    },
    observe({ projectDir, sessionId } = {}) {
      const turn = turnState(readTurn(projectDir, sessionId));

      if (turn.state === "working" || turn.state === "idle") {
        return observed(turn.state, "hook", { lastTurn: null });
      }

      return observed("unknown", "none", { lastTurn: null });
    },
    deliver() {
      return unsupportedCapability("delivery is pull-only: the hooks inject the pending item at sessionStart and can continue at agentStop");
    },
    wake() {
      return unsupportedCapability("Copilot documents no idle notice; a member that is idle stays pending until its next event");
    },
    interrupt(session, { client, started } = {}) {
      const sessionId = session?.sessionId;

      if (!client || typeof sessionId !== "string" || sessionId === "") {
        return unsupportedCapability("ACP `session/cancel` needs a client and the session it started");
      }

      if (typeof started !== "function" || started(sessionId) !== true) {
        return unsupportedCapability(`session ${sessionId} was not started by this lead; only a worker the lead started may be cancelled`);
      }

      // WS13-T6: ACP session/cancel is the only stop call, on that one session.
      return { executor: "server", run: () => client.cancel({ sessionId }) };
    },
    capabilities() {
      return capabilityRows({
        discover: "server",
        pull: "hook",
        observe: "server",
        deliver: unsupportedCapability("pull-only through hooks: no send exists on this host"),
        wake: unsupportedCapability("nothing watches a Copilot session for idleness"),
        activate: unsupportedCapability("the continuation is the host's own agentStop block, not a call this adapter makes"),
        interrupt: unsupportedCapability("ACP `session/cancel` needs a worker the orchestrator spawned"),
      });
    },
  };
}
