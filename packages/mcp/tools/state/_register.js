/** Register the rule_tool_state MCP tool. */
import { z } from "zod/v4";

import { clientInfo } from "../../core/telemetry/recorder/index.js";
import { hostFromClient } from "../../core/agents/peers/index.js";
import { registerTool } from "../router/index.js";
import { projectState } from "./_state.js";

const StateSchema = z.object({
  projectDir: z.string().optional().default(".").describe("Project root directory"),
  peer: z.string().optional().describe("A peer session name to report on: its state, its last prompt and its last turn"),
  peers: z.boolean().optional().describe("List live impersonated sessions in this exact folder, across hosts; no team required."),
  host: z
    .string()
    .optional()
    .describe("The peer's harness: pi, claude, codex, copilot, opencode. Single-peer queries default to the caller's client; peer lists default to all hosts."),
  team: z.string().optional().describe("A team id to report on: one row per member, with the state its record and its adapter prove."),
});

/** Register the rule_tool_state tool. */
export function registerStateTool() {
  registerTool({
    name: "rule_tool_state",
    entry: "action",
    description:
      "One screen of project state: version, ADR count, open plan steps with the next one, dirty tree, last CI conclusion, last handoff. Reads only. With peers=true, list live impersonated sessions in this exact folder; no team required. With peer, report one session. With team, report its members.",
    zodSchema: StateSchema,
    handler: async (arguments_) => ({
      content: [
        {
          type: "text",
          text: await projectState(arguments_.projectDir || ".", {
            peer: arguments_.peer,
            peers: arguments_.peers,
            team: arguments_.team,
            host: arguments_.host ?? (arguments_.peers ? undefined : hostFromClient(clientInfo())),
          }),
        },
      ],
    }),
  });
}
