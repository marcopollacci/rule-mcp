/**
 * @module tools/team/register
 *
 * `rule_tool_team`: one tool, an `action` argument, and a refusal that says who
 * may call it (WS2-T2 of the intercom team plan).
 *
 * `assign` and `close` run against the team record and are lead-only. `create`
 * reserves a team. `join`, `submit`, `verdict` and `reassign` are named in the
 * contract and answer `unsupported` with the workstream that implements them, so
 * a caller learns what is missing instead of guessing why nothing happened.
 */

import { z } from "zod/v4";

import { registerTool } from "../router/index.js";
import { runTeamAction } from "./_actions.js";
import { TEAM_ACTIONS } from "./_assign.js";

const TeamSchema = z.object({
  action: z.enum(TEAM_ACTIONS).describe("What to do: create a team, join it, assign a step, submit it, print a spawn command, close it, or one of the later actions"),
  repository: z.string().optional().describe("Repository root the team works in; setup and create require it and never use the server cwd"),
  teamId: z.string().optional().describe("The team this call is about"),
  caller: z.string().optional().describe("The caller's native session id, which is what the lead check compares"),
  member: z.string().optional().describe("The reserved member name; with join, omit it to bind the reserved lead"),
  plan: z.string().optional().describe("The plan file the step belongs to"),
  step: z.string().optional().describe("The step id, as rule_tool_next resolves it"),
  planPath: z.string().optional().describe("With assign: the plan file, so the step's own text can propose a role"),
  evidence: z.string().optional().describe("With submit: the project-relative evidence path"),
  commit: z.string().optional().describe("With submit: the commit the evidence lives in, when there is one"),
  changed: z.array(z.string()).optional().describe("With submit: the paths the step changed"),
  host: z.string().optional().describe("With join: the native host the session runs in"),
  runtime: z.string().optional().describe("With join: the runtime, when the host has one"),
  sessionId: z.string().optional().describe("With join: the caller's native session id"),
  worktree: z.string().optional().describe("With spawn: the worktree the roster names"),
  surface: z.enum(["cli", "desktop"]).optional().describe("With spawn: a terminal start, or the desktop app's own function as an instruction"),
  permission: z.string().optional().describe("With spawn: the permission mode the roster names, and no other"),
  to: z.string().optional().describe("With reassign: the member the step moves to"),
  outcome: z.enum(["pass", "fail"]).optional().describe("With verdict: what the reviewer decided"),
  gate: z.string().optional().describe("With verdict: the gate command that ran"),
  batchId: z.string().optional().describe("With verdict: the batch the verdict belongs to"),
  next: z.string().optional().describe("With verdict: the one instruction the peer runs next, which is the third fact of the verdict shape"),
  ids: z.array(z.string()).optional().describe("With acknowledge: the item ids the injection named, which reading it is not"),
  prefixes: z.array(z.string()).optional().describe("The member's path prefixes for this step"),
  lead: z
    .object({ host: z.string(), runtime: z.string().optional(), sessionId: z.string().nullable().optional() })
    .optional()
    .describe("The reserved lead; native session identity is bound at join"),
  members: z
    .array(
      z.object({
        name: z.string(),
        role: z.string(),
        host: z.string(),
        runtime: z.string().optional(),
        isolation: z.enum(["worktree", "shared"]),
        worktree: z.string().optional(),
      }),
    )
    .optional()
    .describe("Reserved members, for create"),
  roles: z.record(z.string(), z.array(z.string())).optional().describe("With setup: the writable project-relative path prefixes for each selected role"),
  confirm: z.boolean().optional().describe("With setup: save only after the user confirmed the preview; otherwise return questions or a read-only preview"),
});

/** The tool result shape. */
const answer = (text, { isError = false } = {}) => ({ ...(isError && { isError }), content: [{ type: "text", text }] });

/** Register the rule_tool_team tool. */
export function registerTeamTool() {
  registerTool({
    name: "rule_tool_team",
    entry: "action",
    description: "Interview and set up a team, or run one team action: create, join, assign, submit, spawn, verdict, reassign or close. Assign, reassign and close are lead-only.",
    zodSchema: TeamSchema,
    advertise: ["action"],
    handler: async (arguments_) => {
      const { text, isError } = runTeamAction(arguments_);

      return answer(text, { isError });
    },
  });
}
