# 272: Close out plan _github-backlog

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: docs, closeout, plan, ci, tokensave
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The plan record docs/plans/_github-backlog.md finished with every checkbox closed. It repaired the red main branch, landed the three external pull requests, added the TokenSave hardening and the group A release. The source file was deleted after its work crossed the release boundary.

## Outcome

- WS0 restored server.json version sync after removing the nonexistent npm package entry, split the 175-line test and held branch coverage above the 92% floor.
- WS1 merged PR #17, #18 and #19 with their corrections: Windows hook commands, Angular ChangeDetectionStrategy.Eager wording, the a11y role-button and button-name fixes, and the a11y corpus pairs.
- WS2 stated fork approval in CONTRIBUTING.md, documented the Windows shard limit, isolated USERPROFILE beside HOME, and widened the decision-client timeout race margin.
- WS3 merged the Dependabot PRs and recorded the pnpm setup successor decision.
- WS4 merged PR #21, added cross-platform TokenSave lookup including .cmd shims, moved MCP graph reads and sync off the event loop, dropped the config subprocess path, added capability detection and pinned the v7.19.1 integration workflow.
- WS5 and WS6 recorded ADR 270 and ADR 271, stabilized the fingerprint protector for nested template literals, and refreshed the changelog.

### Release evidence

- Group A first cut v0.3.1 at efdb965e; its Linux coverage gate measured 91.97% and fell below the 92% floor.
- The dead inline scanner copy was removed and branch tests added; v0.3.2 released at eb03f8fa.
- ci run 49629383340 succeeded on v0.3.2; Release run 49629383544 succeeded; Scorecard run 49629383245 succeeded.
- Local gates: census:check current, lint 0 errors, coverage 92.17% branches, node scripts/ci/run-tests/index.mjs all 3841 tests / 3837 pass / 4 skipped.

## Decision

Fold the record into this ADR and delete the source plan file. The full text stays in git history and the release tags keep the evidence.

## Consequences

docs/plans/_github-backlog.md is gone from the tree and the plan-of-plans index carries no active row or open-step text for it. Group B starts from the next planned release.

## What would end this

The work this plan closed returns: a repaired gate, merged pull request or TokenSave contract reopens.

## Alternatives Considered

1. Keep the completed plan as an active node (rejected: the index must list open work only)
1. Keep the stale row in plan-of-plans.md with open-step text (rejected: it misstates the queue)
