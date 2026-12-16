# 273: Close out plan _dependency-sweep-closeout

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: docs, closeout, plan, ci, release
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The plan record docs/plans/_dependency-sweep-closeout.md tracked the tail of the 2026-12-05 dependency bump. Its final open step WS4-T4 waited for one real tag run to prove the download-artifact and action-gh-release path. Tag v0.3.2 gave that observation.

## Outcome

- WS1 ignored .obsidian/ and pruned stale minimumReleaseAgeExclude entries.
- WS2 ticked the Dependabot plan evidence and registered the plan in plan-of-plans.md.
- WS3 pinned zizmor 1.33.1 and added its workflow test.
- WS4 proved the build and verify steps locally, then observed the real v0.3.2 tag run: Release run 49629383544 succeeded for build, verify and release jobs on tag v0.3.2 at eb03f8fa. Build uploaded the artifact, verify downloaded it, checked the checksum and installed the tarball, and release ran action-gh-release with the changelog body.
- WS5 recorded ADR 254 and ADR 255.

## Decision

Fold the record into this ADR and delete the source plan file. The full text stays in git history and the v0.3.2 tag run is the release proof.

## Consequences

docs/plans/_dependency-sweep-closeout.md is gone from the tree and the plan-of-plans index carries no active row or open-step text for it. A later release can reuse this record as the tag-run proof.

## What would end this

A release workflow change reopens the tag-run proof, or a dependency sweep needs a new closeout record.

## Alternatives Considered

1. Keep the plan active while its slice waits (rejected: WS4-T4 is observed now)
1. Keep the stale row in plan-of-plans.md with WS4-T4 open (rejected: the queue must match the files)
