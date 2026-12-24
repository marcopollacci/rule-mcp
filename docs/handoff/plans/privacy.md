# privacy

- **Plan**: `docs/plans/privacy.md` (retired on 2026-11-23.)
- **ADR**: 284 (`284-close-out-plan-privacy.md`)

## Delivered

- WS1-T1 - F-P1 (high): Level anonymous keeps prompt text.
- WS1-T1.1: Read RULE_MCP_NO_PROMPT_TEXT in promptsEnabled().
- WS1-T1.2: Keep RULE_MCP_NO_PROMPTS as the prompt-list key only.
- WS1-T1.3: Add a test: level anonymous leaves no prompt text.
- WS1-T2 - F-P12 (high): Slug collision lets cleanup delete another project's transcripts.
- WS1-T2.1: Filter pi and claude sessions by the recorded cwd.
- WS1-T2.2: Add a test: /app-one and /app/one stay separate.
- WS1-T3 - F-P2 (high): The 7-day raw retention never runs.
- WS1-T3.1: Call maintain() from the recorder write path.
- WS1-T3.2: Add a test: an 8-day-old event is dropped.
- WS2-T1 - F-P13 (medium): Cleanup covers four agents; four more survive erasure.
- WS2-T1.1: State the coverage limit in the erasure section.
- WS2-T1.2: List each skipped agent with its reason.
- WS2-T2 - F-P3 (medium): Retention is scoped to the current project.
- WS2-T2.1: Add a sweep over projects/.
- WS2-T2.2: Delete a project directory whose log and rollup are expired.
- WS2-T3 - F-P5 (medium): Prompt text is recorded verbatim by default.
- WS2-T3.1: Decide the default: text or length.
- WS2-T3.2: Document the decision in docs/11-privacy.md.
- WS2-T4 - F-P7 (medium): Self-update git fetch is absent from the privacy chapter.

## Where it lives now

The ADR holds the decision and its consequences. This file records that the
plan closed and what it delivered; nothing in it is open.
