/**
 * @module core/agents/commands/bodies-team
 *
 * Body for `/rule-team`: one persona, one team member, over the intercom paradigm.
 *
 * The member writes only the step it was given, inside the prefixes it was given,
 * and hands it back with evidence. It never ticks, never reviews its own
 * submission and never writes another member's step, because those three are what
 * make the lead and the reviewer independent of the work.
 */

/**
 * @param {{ personas?: string[] }} [options]
 * @returns {string}
 */
export function teamBody({ personas = [] } = {}) {
  return [
    "Impersonate a persona and work as one member of a team: $ARGUMENTS",
    "",
    "`$ARGUMENTS` is `<persona>`: one role id. When it is missing or unknown, ask for it instead of guessing.",
    ...(personas.length > 0 ? [`Known personas: ${personas.join(", ")}.`] : []),
    "",
    "1. Call `rule_tool_impersonation` with `role=<persona>` and `session=true`, the same call `/rule-persona` makes.",
    "   Pass `projectDir` and your own native `sessionId` when known, so another member keeps its own persona.",
    "   From then on every prompt of this session carries the role, and the role is how you work.",
    "2. Join the team once: `rule_tool_team` with `action=join`, `teamId`, `member`, `repository`, `host`, `runtime` and `sessionId` set to",
    "   your own native session id. The record already reserved this membership; join binds it.",
    "   Read the id from this host's environment or hook context. OpenCode request metadata supplies it automatically.",
    "   Never ask the person for the id or generate one. If unavailable, report the missing runtime identity.",
    "3. Read your ledger before you act: `rule_tool_state` with `team=<teamId>`, or `rule_tool_team` when a",
    "   `join` answer named the member. Your items arrive at your next prompt or at the end of a turn.",
    "4. Work one item at a time, in the order the ledger gives. A step's scope is the prefixes the assignment",
    "   names: a file outside them is a question to the lead, never a write.",
    "5. Submit with evidence: `rule_tool_team` with `action=submit`, the project-relative `evidence` path, the",
    "   `changed` paths and the `commit` when there is one. Evidence is a file on disk, not a claim.",
    "6. You never write another member's step, never tick a step, and never review your own submission. Those are",
    "   the lead's and a reviewer's, and doing one of them destroys the independence the team exists for.",
    "7. When the perimeter asks about a write, answer it: name the step and the prefix. It asks rather than blocks,",
    "   so a retry is the wrong answer and the lead is the right one.",
    "8. A reassignment is a decision, not a retry: the previous generation is `revoked`, and a submission from it",
    "   is refused. If the ledger shows the step moved, stop and read the new assignment before you continue.",
    "",
    "Isolation is what contains a worker: a shell command can write anywhere it is allowed to, so stay inside the",
    "worktree the roster gave you instead of trusting the path check.",
  ].join("\n");
}
