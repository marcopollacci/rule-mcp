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

import { intercomSection } from "../_intercom.js";

/** The one line that decides whether the coordination works. */
const ONE_AT_A_TIME = [
  "One session works at a time. Before you act, check that the peer is idle; while you work, the peer waits.",
  "A message from the peer is its turn ending, and a message you send hands it the next instruction. Where the",
  "channel offers an idle notice, ask for one instead of polling; where it does not, read the state and never",
  "assume it.",
].join("\n");

/**
 * @param {{ personas?: string[], hosts?: string[] }} [options]
 * @returns {string}
 */
export function sidecarBody({ personas = [], hosts } = {}) {
  return [
    "Impersonate a persona and orchestrate a peer session: $ARGUMENTS",
    "",
    "`<persona>` is one role id, or `none`. `<peer-session>` is the name the person gave the other chat; when it is",
    "missing, ask for it once.",
    ...(personas.length > 0 ? [`Known personas: ${personas.join(", ")}.`] : []),
    "",
    "1. Call `rule_tool_impersonation` with `role=<persona>` and `session=true`, the same call `/rule-persona` makes.",
    "   From then on every prompt of this session carries the role.",
    "2. Read the peer before you write anything: call `rule_tool_state` with `peer=<peer-session>`. It answers",
    "   with the state the transcript proves, the peer's last prompt and its last turn. `state: working` means a",
    "   tool call is unanswered, so the peer is inside a tool: wait, and say what you saw. `state: unknown` means",
    "   the transcript cannot prove it is idle, never that it is. When the name matches no session, say so and",
    "   stop instead of guessing a folder.",
    "3. Take the peer's last finished batch and verify it against the tree: run the gates it names, re-read the files",
    "   it changed, and look for the decision it got wrong. Criticize, refute and correct; do not restate its report.",
    "4. Write nothing in the repository except `docs/sidecar/`. Everything else this session produces is a message",
    "   to the peer, or nothing.",
    "5. When the verdict is ready, send it to `<peer-session>` over the channel your harness has: the verdict, the",
    "   corrections in the order they must be applied, and the single command the peer runs next. One message per",
    "   batch.",
    "6. Then stop and wait. Do not run the peer's next step yourself, and do not start work of your own.",
    "",
    ONE_AT_A_TIME,
    "",
    intercomSection(hosts),
    "",
    "A verdict is `PASS` only when you ran the gate yourself and saw it green. Silence is not idleness, and a file",
    "that changed after your run is a measurement from a tree that no longer exists.",
    "",
    "The only path this session writes is `docs/sidecar/`; when it does write one, finish by proposing a",
    "conventional commit with a mandatory scope for it, e.g. `docs(sidecar): verify <batch>` as a suggestion to",
    "the peer, never a commit made from this chat.",
  ].join("\n");
}
