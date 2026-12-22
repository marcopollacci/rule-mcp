# 284: Close out plan privacy

- **Date**: 2026-12-22
- **Status**: accepted
- **Tags**: docs, closeout, plan
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The plan record docs/plans/privacy.md, "privacy plan", finished with 42 closed items on 2026-11-23..

## Outcome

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
- ...and 22 more step(s) in the closed record.

### Plan prose

- **Role**: privacy v2. - **Date**: 2026-11-23.

Steps re-derived from the open findings in [the review](../reviews/privacy.md) on every run, worst first, grouped into one workstream per severity. Mark an executed step or sub-step with `[x]` - the next sync keeps the mark while its finding stays open. This file is deleted by the run that finds nothing open.

Reference: [the audit](../audits/privacy.md) holds the measured evidence for every step below.

Depends on: WS2 depends on WS1.

Feeds: WS1 feeds WS2, and WS2 feeds WS3.

Shared files: `docs/11-privacy.md` is touched by WS2-T4, WS2-T3 and WS3-T7.

## Decision

Fold the record into this ADR and the session handoff, then delete the source file. The full text stays in git history.

## Consequences

docs/plans/privacy.md is gone from the tree; this ADR keeps what it delivered and the handoff of this session names it.

## What would end this

The work this plan closed returns: a step it dismissed reopens, and this ADR no longer explains why.
