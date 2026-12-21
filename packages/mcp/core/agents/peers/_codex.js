/**
 * @module core/agents/peers/codex
 *
 * The Codex adapter. Discovery reads the rollouts the CLI already writes, so a
 * socket or a daemon is not required to find a session; delivery uses the
 * documented `codex queue` argv, which makes this the first host whose `deliver`
 * the server performs itself (WS9-T6).
 *
 * Two of the five answers stay honest and narrow. `observe` reads the turn ledger
 * first and the transcript second, exactly like pi, because a rollout proves only
 * that a call id is open. `activate` is a server call whose result is
 * `unconfirmed`: the CLI documents that a failed resume warns and still succeeds.
 */

import { homedir } from "node:os";

import { readTurn, turnState } from "../../session/_turns.js";
import { listSessions } from "../transcripts/_sessions.js";
import { capabilityRows, observed, unsupportedCapability } from "./_contract.js";
import { runCodexQueue } from "./_codex-run.js";
import { fileOfSession, readCodexSession } from "./_codex-session.js";

/** A session id Codex assigns: a UUID, and nothing else. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every rollout of one project, oldest first. */
const projectSessions = (projectDir, home) => listSessions({ agent: "codex", projectDir, home }).sessions ?? [];

/** The capability rows this host reports. */
const CAPABILITIES = capabilityRows({
  discover: "server",
  pull: "hook",
  observe: "server",
  deliver: "server",
  wake: unsupportedCapability("nothing watches a Codex thread for idleness"),
  activate: "server",
  interrupt: unsupportedCapability("app-server `turn/interrupt` is documented and not wired here"),
});

/**
 * The Codex adapter.
 *
 * @param {{ home?: string, queue?: typeof runCodexQueue }} [options]
 * @returns {object} an adapter that satisfies the contract
 */

export function createCodexAdapter({ home = homedir(), queue = runCodexQueue } = {}) {
  const resolve = (projectDir, sessionId) => {
    const file = fileOfSession(projectSessions(projectDir, home), sessionId);

    return file === null ? null : readCodexSession(file);
  };

  return {
    host: "codex",
    discover({ name, sessionId, projectDir } = {}) {
      const wanted = String(sessionId ?? name ?? "").trim();

      if (projectDir === undefined || !UUID.test(wanted)) {
        return { status: "none", reason: "a Codex peer is addressed by its session UUID inside one project; a title is not an address" };
      }

      const found = resolve(projectDir, wanted);

      return found === null ? { status: "none", reason: `no rollout in this project carries the session ${wanted}` } : { status: "found", session: found };
    },
    observe({ projectDir, sessionId } = {}) {
      const session = sessionId === undefined ? null : resolve(projectDir, sessionId);
      const lastTurn = session?.lastTurn ?? null;
      const turn = turnState(readTurn(projectDir, sessionId));

      if (turn.state === "working" || turn.state === "idle") {
        return observed(turn.state, "hook", { lastTurn });
      }

      if (turn.state === "ended") {
        return observed("idle", "hook", { lastTurn });
      }

      if (session && session.open.size > 0) {
        return observed("working", "transcript", { lastTurn });
      }

      return observed("unknown", "none", { lastTurn });
    },
    deliver(session, item) {
      const run = queue({ thread: session?.sessionId, message: item?.text, resume: false });
      const unsupported = { executor: "unsupported", reason: run.reason ?? "the queue command refused this nudge" };

      return run.queued ? { executor: "server", run: () => run } : unsupported;
    },
    wake() {
      return unsupportedCapability("Codex documents no idle notice; activation is a separate `codex queue --resume`, reported unconfirmed");
    },
    capabilities() {
      // Codex serves delivery and activation, and names the two it does not.
      return CAPABILITIES;
    },
  };
}
