/**
 * @module core/agents/commands/bodies-sidecar
 *
 * Body for `/rule-sidecar`: a persona that also orchestrates a peer session.
 *
 * The shape came from a real run of two pi chats in one folder: the peer works,
 * goes idle, the sidecar verifies and refutes before it accepts, and then hands
 * the next step back. The failure that run paid for is the one this body leads
 * with: with nothing enforcing "one chat at a time", both sessions execute at
 * once and the verification finds a tree that is still moving.
 *
 * @see skills/rule-process-bmad/SKILL.md - the review-before-plan sequence
 */

import { CHANNELS, OUTBOX } from "../_intercom-hosts.js";

/** The one line that decides whether the coordination works. */
const ONE_AT_A_TIME = [
  "One session works at a time. Before you act, check that the peer is idle; while you work, the peer waits.",
  "A message from the peer is its turn ending, and a message you send hands it the next instruction. Where the",
  "channel offers an idle notice, ask for one instead of polling; where it does not, read the state and never",
  "assume it.",
].join("\n");

/**
 * The verdict, written once so the body and the record cannot describe two
 * different shapes (WS4-T1 of the sidecar plan, reused by the team record).
 *
 * Three fields, in this order, and nothing else: what was verified, what proved
 * it, and the one step the peer runs next.
 */
export const VERDICT_FIELDS = ["batch", "gate", "next"];

/** The three lines a verdict carries, in the order it writes them. */
export const VERDICT_SHAPE = [
  "   - `batch: <batch id>` - the batch you verified, never the peer's whole history.",
  "   - `gate: <the command you ran>` and what it printed - a gate you did not run is a guess, not a verdict.",
  "   - `next: <one instruction>` - the single step the peer runs after this message, and nothing else.",
].join("\n");

/**
 * The hosts this catalog ships with no documented channel, named in the fallback
 * line so a reader is not told to "find a channel" by guessing.
 *
 * @param {string[]} [hosts]
 * @returns {string}
 */
function withoutChannel(hosts = []) {
  const named = new Set(Object.keys(CHANNELS));
  const missing = hosts.filter((id) => !named.has(id));

  return missing.length === 0 ? "" : ` (${missing.join(", ")})`;
}

/**
 * @param {{ personas?: string[], hosts?: string[] }} [options]
 * @returns {string}
 */
export function sidecarBody({ personas = [], hosts } = {}) {
  return [
    "Impersonate a persona as a sidecar: analyze, test and judge, and write nothing: $ARGUMENTS",
    "",
    "`$ARGUMENTS` is `<persona>`: one role id, or `none`. The persona decides what you examine and how you judge;",
    "the sidecar decides what you may not do, which is write. A peer session is a fact of the conversation, not an",
    "argument: when one is in play, the person names it, and you ask once if the name is missing.",
    ...(personas.length > 0 ? [`Known personas: ${personas.join(", ")}.`] : []),
    "",
    "1. Call `rule_tool_impersonation` with `role=<persona>`, `session=true` and `mode=sidecar`.",
    "   Pass `projectDir` as this session's folder and `sessionId` as its native id; OpenCode supplies the id through request metadata.",
    "   The MCP connection registers live presence. Discover impersonated peers with `rule_tool_state`, `peers=true` and `projectDir`.",
    "   From then on every prompt of this session carries the role.",
    "2. Read the peer before you judge anything: call `rule_tool_state` with `peer=<peer-session>` and the",
    "   `host` the peer runs in. Follow what it prints. `state: working` means the peer is inside a turn: wait,",
    "   and say what you saw. `state: idle` is a proof, and it names its `proof`. `state: unknown` means nothing",
    "   could prove it is idle, never that it is. The `deliver:` and `wake:` lines say who acts: an instruction you",
    "   use verbatim, or a statement that the server sends it and you only report the state. Never invent a channel.",
    "3. The unit of review is the peer's last finished batch: the prompts it received and the tree it left, never its",
    "   whole conversation and never the summary it gave you. Verify that batch against the tree: run the gates it",
    "   names, re-read the files it changed, and look for the decision it got wrong. Criticize, refute and correct;",
    "   do not restate its report.",
    "4. You write nothing: not the fix, not the test, not the plan. Nothing outside `docs/sidecar/` is written by",
    "   this session, and there only a verdict for a peer, in the fallback file this body names.",
    "5. When the verdict is ready, send it to `<peer-session>` over the channel your harness has. One message per",
    "   batch, and it carries three things and nothing else:",
    VERDICT_SHAPE,
    "6. Say which path carried it: `SendMessage` or `intercom_send` for a channel, the fallback file for the file,",
    "   and quote the line you appended. A later reader has to tell a channel message from a file message.",
    "7. Then stop and wait. This command does not run the peer's next step; do not start work of your own.",
    "8. A sidecar commands the peer, it does not only judge. You drive a development plan forward one workstream",
    "   at a time. Call `rule_tool_next` for the open step of the current workstream, send it to the peer as the",
    "   `next:` instruction, and verify the batch it comes back with. Inside a workstream you decide the next",
    "   step yourself and run the loop without asking the human: next step, peer works, peer idle, gate, verdict.",
    "9. A workstream ends at the human gate. When no open step is left in the workstream, report to the human",
    "   what the workstream proved, the gate you ran and what it printed, and the workstream you propose next.",
    "   Then stop and wait for the human's word. Never open the next workstream on your own.",
    "",
    ONE_AT_A_TIME,
    "",
    `When the tool answers \`unsupported\` for that host, coordinate through \`${OUTBOX}\`, one line per message, and say that you did. Hosts with no documented channel${withoutChannel(hosts)} use the same file.`,
    "",
    "Three facts about a chat channel, because each one has cost a run: a slash command sent in a message arrives as",
    "plain text and runs nothing. A message cannot approve a permission request, so a peer waiting at a prompt stays",
    "waiting. A message you sent is not a message the peer read.",
    "",
    "Never ask the peer to run an action this session was denied. A refusal is a decision about the work, not about",
    "the session that asked.",
    "A verdict is `PASS` only when you ran the gate yourself and saw it green. Silence is not idleness, and a file",
    "that changed after your run is a measurement from a tree that no longer exists.",
    "",
    "The only path this session writes is `docs/sidecar/`; when it does write one, finish by proposing a",
    "conventional commit with a mandatory scope for it, e.g. `docs(sidecar): verify <batch>` as a suggestion to",
    "the peer, never a commit made from this chat.",
  ].join("\n");
}
