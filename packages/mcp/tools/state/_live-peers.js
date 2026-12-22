/** @module tools/state/live-peers - live impersonated sessions in one folder, without a team. */
import { listLivePeers } from "../../core/session/_live-peers.js";
import { sessionFolder } from "../../core/session/_identity.js";

/** Render process presence separately from the turn state that hooks can prove. */
export function livePeersScreen(projectDir, options = {}) {
  const peers = listLivePeers(projectDir, options);

  return [
    "# Live peers",
    "",
    `- folder: ${sessionFolder(projectDir)}`,
    "- presence: open MCP connection with verified process identity; shared runtimes can register several sessions",
    ...(peers.length === 0
      ? ["- no live impersonated peers"]
      : peers.map(
          (peer) =>
            `- ${peer.host} \`${peer.sessionId.replaceAll(/[\r\n`]/gu, " ")}\`: ${peer.role} (${peer.mode}), state: ${peer.state}, MCP PID: ${peer.pid}, proof: ${peer.proof}`,
        )),
  ].join("\n");
}
