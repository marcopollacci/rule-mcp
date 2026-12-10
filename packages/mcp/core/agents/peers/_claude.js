/**
 * @module core/agents/peers/claude
 *
 * The Claude Code adapter. Two facts come from the host, and the adapter states
 * which one answered: the turn ledger (WS4) proves `working` and `idle` with
 * proof `hook`, and the transcript is the fallback that can only prove an open
 * call id.
 *
 * The channel is a chat one: `SendMessage` reaches a named session, and the
 * idle notice is a separate capability that needs both sessions on 2.1.236.
 * Delivery is therefore a model instruction, never a server send (WS5-T6, T7).
 */

import { homedir } from "node:os";

import { readTurn, turnState } from "../../session/_turns.js";
import { listSessions } from "../transcripts/_sessions.js";
import { capabilityRows, modelDelivery, observed, unsupportedCapability } from "./_contract.js";
import { readClaudeSession } from "./_claude-session.js";

/** The documented floor for cross-session messaging. */
export const CLAUDE_MESSAGE_SINCE = "2.1.224";

/** The documented floor for an idle notice, in both sessions. */
export const CLAUDE_IDLE_SINCE = "2.1.236";

/** Every transcript of one project, oldest first. */
function projectSessions(projectDir, home) {
  return listSessions({ agent: "claude", projectDir, home }).sessions ?? [];
}

/** The capability rows this host reports. */
const CAPABILITIES = capabilityRows({
  discover: "server",
  pull: "hook",
  observe: "server",
  deliver: "model",
  wake: "model",
  activate: unsupportedCapability("SendMessage starts nothing on its own; an idle notice only reports the next idle"),
});

/**
 * The Claude adapter, over one home and the transcripts under it.
 *
 * @param {{ home?: string }} [options]
 * @returns {object} an adapter that satisfies the contract
 */

export function createClaudeAdapter({ home = homedir() } = {}) {
  const sessionByFile = (file, projectDir) => readClaudeSession(file, projectDir);

  return {
    host: "claude",
    discover({ name, projectDir } = {}) {
      const wanted = String(name ?? "")
        .trim()
        .toLowerCase();

      if (wanted === "" || projectDir === undefined) {
        return { status: "none", reason: "a name and a project are required to scope the lookup" };
      }

      const hits = projectSessions(projectDir, home)
        .map((session) => sessionByFile(session.path, projectDir))
        .filter((session) => session !== null && session.name.toLowerCase() === wanted);

      if (hits.length === 1) {
        return { status: "found", session: hits[0] };
      }

      if (hits.length > 1) {
        return { status: "ambiguous", candidates: hits };
      }

      return { status: "none", reason: `no Claude session named "${name}" in this project` };
    },
    observe({ projectDir, sessionId, file } = {}) {
      const record = readTurn(projectDir, sessionId);
      const turn = turnState(record);
      const resolved = file ?? projectSessions(projectDir, home).find((candidate) => candidate.id === sessionId)?.path;
      const session = resolved === undefined ? null : readClaudeSession(resolved, projectDir);

      if (turn.state === "working" || turn.state === "idle") {
        return observed(turn.state, "hook", {
          lastTurn: session?.lastTurn ?? null,
          ...(record?.promptId && { batchId: record.promptId }),
        });
      }

      if (session && session.open.size > 0) {
        return observed("working", "transcript", { lastTurn: session.lastTurn });
      }

      return observed("unknown", "none", { lastTurn: session?.lastTurn ?? null });
    },
    deliver(session, item) {
      return modelDelivery(`Send \`SendMessage\` to "${session?.name ?? "the peer"}" with: ${item.text}`);
    },
    wake() {
      return modelDelivery(
        `Send \`SendMessage\` with \`notify_when_idle\` and no message (needs ${CLAUDE_IDLE_SINCE} in both sessions; same machine, main conversation, twelve hours)`,
      );
    },
    capabilities() {
      return CAPABILITIES;
    },
  };
}
