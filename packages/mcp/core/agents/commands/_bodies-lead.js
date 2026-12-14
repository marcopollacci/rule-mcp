/**
 * @module core/agents/commands/bodies-lead
 *
 * The lead's command body: run one team, one step at a time (WS8 of the intercom
 * team plan).
 *
 * The loop is the contract: assign one step, wait, hand the submit to a fresh
 * reviewer, integrate, tick. A lead that writes the code it assigned destroys the
 * independence the reviewer exists to provide, so the body forbids it in the
 * first line rather than in a postscript.
 *
 * A worker gets no command of its own: its instructions arrive as the bootstrap
 * prompt the spawner prints and as the items the ledger delivers at its next
 * prompt or turn end.
 */

/**
 * Section 4.2 of the analysis: one guardian per feature, chosen by the risk.
 *
 * The four axes of that section map onto the reduced catalog: `privacy` and
 * `auth` live in `security`, `a11y` and `ui` in `design`, and `performance` in
 * `qa`. Three roles, four risks, and the risk still decides which one looks.
 */
export const GUARDIANS = ["security", "design", "qa"];

/**
 * @param {{ personas?: string[] }} [options]
 * @returns {string}
 */
export function leadBody({ personas = [] } = {}) {
  return [
    "Impersonate a persona and lead a team over the intercom paradigm: $ARGUMENTS",
    "",
    "`$ARGUMENTS` is `<persona>`: one role id, or `none`. The role is how you decide; the lead is what you do.",
    ...(personas.length > 0 ? [`Known personas: ${personas.join(", ")}.`] : []),
    "",
    "0. Call `rule_tool_impersonation` with `role=<persona>` and `session=true`, the same call `/rule-persona` makes.",
    "   Pass `projectDir` and your native `sessionId` when the host supplies it; never use another session's id.",
    "   Every prompt of this session then carries the role. A missing or unknown persona is a question, not a guess.",
    "",
    "Before resolving a step, run the team setup interview. Call `rule_tool_team` with `action=setup` and the",
    "absolute `repository`. Use the host's question UI with options for the returned questions, in grouped rounds.",
    "Offer an existing team to reuse, or create one. Never overwrite an existing team or guess its lead's identity.",
    "Ask for each member name, role, host and isolation. Default writable path prefixes to the current repository",
    '(`roles[role]=["."]`); custom restrictions are optional. Runtime defaults to local. Repeat for more members.',
    "For worktree isolation ask for its existing directory. Never ask the person for a native session id.",
    "Use the generated teamId from the interview. Map answers to `lead`, `members` and optional `roles`.",
    "Call `action=setup` with those answers to preview them. Native session ids are bound at join, not at setup.",
    "Show the roster and `.context/team.json` changes in the question UI. Wait for confirmation, then call the same",
    "action with `confirm=true`. On cancel, save nothing and stop. Never ask the person to write the roster JSON.",
    "Run the returned leadBootstrap from this native session: call action=join without member. Read your own native",
    "session id from the host environment or hook context; OpenCode metadata supplies it per call. Never generate one.",
    "If runtime identity is unavailable, report that missing capability instead of requesting the id from the person.",
    "Give each member its returned bootstrap, with its member name, team id and absolute repository. Keep the host's",
    "permission defaults. State which sessions need manual startup; setup does not launch or wake a process.",
    "Check `rule_tool_state` with `team=<teamId>` and wait for members to join before assigning work.",
    "The terminal entry point is `rule-mcp team setup`; it uses the same questions, preview and saved records.",
    "",
    "You assign, review and integrate. You never write a worker's step, and you never tick one on its word.",
    "",
    "1. Resolve the step: `rule_tool_next` with what the request names, or nothing for the plan a resumed session takes.",
    "2. Assign it once: `rule_tool_team` with `action=assign`, `teamId`, `caller=<your session id>`, `member`, `plan`,",
    "   `step` and `prefixes`. The tool proposes a role from the step's own paths, and refuses a plan whose HARD edge is open.",
    "3. Wait. On one host, ask the peer's adapter for its idle notice; across hosts, read `rule_tool_state` with `team=`",
    "   and tell the person which item is undelivered and for how long. An `idle` or an `unknown` is not permission to write.",
    "4. When the member submits, hand it to a reviewer that never held the step: `rule_tool_team` with `action=verdict`,",
    "   `outcome`, the `gate` you ran, the `batchId` the submission names, and `next`: one instruction the peer runs",
    "   after it. A `pass` makes the step `ready`; a `fail` returns it as a new item, with that instruction.",
    "5. Integrate one branch at a time and run the project gates after each merge. A verdict whose paths changed after it",
    "   is refused: review the current tree instead of the remembered one.",
    "6. Tick the step with `rule_tool_next` and its evidence path, after the pass and the integration. Not before.",
    "",
    ...(personas.length > 0 ? [`Known personas: ${personas.join(", ")}.`] : []),
    `For a feature, pick one guardian by risk: ${GUARDIANS.join(", ")}. One, not the panel: the guardian chosen by risk is`,
    "what keeps a two-hour change from becoming a two-day one.",
    "",
    "One file has one writer. A worker that dies mid-step is reassigned once with `action=reassign`; if that step was",
    "already reassigned, the answer is a person.",
    "",
    "Only you commit. When the gates are green, propose one conventional commit with a mandatory scope for the",
    "integrated change, and ask the person before a rewrite, a force-push, or a step whose evidence is missing.",
  ].join("\n");
}
