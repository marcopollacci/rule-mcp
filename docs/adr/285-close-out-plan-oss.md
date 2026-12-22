# 285: Close out plan oss

- **Date**: 2026-12-22
- **Status**: accepted
- **Tags**: docs, closeout, plan
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The plan record docs/plans/oss.md, "oss plan", finished with 44 closed items on 2026-11-23.

## Outcome

- WS1-T1 - Step 1 - E1 (high): License is a pointer file, so hosts cannot name it. GitHub returns NOASSERTION and the community profile returns key other.
- WS1-T1.1 - 1.1: Put the full MIT text in LICENSE and keep LICENSES/MIT.txt as the REUSE copy.
- WS1-T1.2 - 1.2: Re-run the GitHub license detection and record the new spdx_id. gh api repos/pixu1980/rule-mcp/license returns MIT at a6d0218d; before that commit it returned NOASSERTION, because the file carried a heading and a fence around the text and licensee reads the raw text only.
- WS1-T2 - Step 2 - E2 (high): Three documents disagree on the install route, and server.json advertises an npm package that returns 404. Resolved in 2.1 and 2.2: one route, four sources agreeing.
- WS1-T2.1 - 2.1: Pick the one install route the project supports today. Chosen: git clone plus the release tarball. No npm package exists, rule-mcp update works only in a clone, and pnpm release ships a tarball.
- WS1-T2.2 - 2.2: Align README.md, CONTRIBUTING.md, docs/08-release.md and server.json packages with that route. server.json no longer advertises an npm package, and CONTRIBUTING.md no longer calls packages/mcp published. README and the release chapter already said there is none.
- WS1-T3 - Step 3 - E6 (high): Branch protection is off and GOVERNANCE points at owner action 16.5 that no plan file holds.
- WS1-T3.1 - 3.1: Enable branch protection on main with the ci checks and one review.
- WS1-T3.2 - 3.2: Replace the 16.5 reference in GOVERNANCE.md with the live setting or a current owner action.
- WS1-T4 - Step 4 - E7 (high): Scorecard finds 0 approved changesets of 30 sampled, with one human reviewer and CODEOWNERS set to one login.
- WS1-T4.1 - 4.1: Review pull requests through the host review flow so approvals are recorded. DONE 2026-12-21: branch protection requires one approving review and the review rule is in GOVERNANCE.md.
- WS1-T4.2 - 4.2: Add a second reviewer or document the solo-maintainer review rule in GOVERNANCE.md.
- WS2-T1 - Step 5 - E10 (medium): SECURITY-INSIGHTS.yml names rule instead of rule-mcp, cites a deleted plan, and is 73 days stale.
- WS2-T1.1 - 5.1: Rename the project and repository entries to rule-mcp.
- WS2-T1.2 - 5.2: Point the assessment comment at a file that exists and refresh last-updated.
- WS2-T2 - Step 6 - E11 (medium): The repository sets no topics, keeps discussions off, and the README carries no badge or example.
- WS2-T2.1 - 6.1: Add repository topics for mcp, ai-agents and styleguide.
- WS2-T2.2 - 6.2: Decide whether Discussions opens, and record the decision.
- WS2-T3 - Step 7 - E12 (medium): The only outside pull request closed in 34 seconds, unmerged, with no review.
- WS2-T3.1 - 7.1: Reply with the triage path on the next outside contribution and record the response time. DONE 2026-12-21: triage path replied on PRs 31, 30, 28; response times 5, 6, 7 days.
- ...and 24 more step(s) in the closed record.

### Plan prose

- **Role**: oss v1 - **Date**: 2026-11-23

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Steps re-derived from the open findings in [the review](../reviews/oss.md) on every run, worst first, grouped into one workstream per severity. Mark an executed step or sub-step with `[x]` - the next sync keeps the mark while its finding stays open. This file is deleted by the run that finds nothing open.

Depends on: WS2 after WS1 (shared CONTRIBUTING.md and README.md). Depends on: WS3 after WS2 (shared GOVERNANCE.md and CONTRIBUTING.md). Feeds: none. Every edge ends inside this plan. Shared files: `CONTRIBUTING.md` (E2, E3, E4, E5), `GOVERNANCE.md` (E6, E15), `README.md` (E2, E3, E17), `SECURITY-INSIGHTS.yml` (E10).

Reference: [the audit](../audits/oss.md) and [the review](../reviews/oss.md). Evidence skills: [readme](../../skills/rule-process-readme/SKILL.md), [npm-release](../../skills/rule-process-npm-release/SKILL.md). Also [changelog](../../skills/rule-process-changelog/SKILL.md) and [adr](../../skills/rule-process-adr/SKILL.md).

## Decision

Fold the record into this ADR and the session handoff, then delete the source file. The full text stays in git history.

## Consequences

docs/plans/oss.md is gone from the tree; this ADR keeps what it delivered and the handoff of this session names it.

## What would end this

The work this plan closed returns: a step it dismissed reopens, and this ADR no longer explains why.
