# Pending: A team ledger with a perimeter, pulled by the host and reserved before launch

- **Date**: 2026-12-08
- **Status**: accepted
- **Tags**: intercom, team, guardrails
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The adapters plan gave one pair on the file ledger. WS1 to WS8 of the team plan add a lead, workers with a write perimeter, a reviewer and a spawn surface. The owner chose isolation per team, both a lead instruction and a CLI for spawn, 'no assignment, no write', and a ledger the worker's own hooks pull.

## Decision

`.context/team.json` maps a role id to path prefixes and may carry a roster. The record lives under `team/` in the state directory, keyed by repository and team id, with every member reserved before any process starts and bound to a namespaced native key `host:runtime:sessionId`. Items move through pending, delivered, acknowledged and completed; the host pulls them at UserPromptSubmit and may continue at Stop, for members only. The write perimeter is decided inside the guard subcommand that already runs before a write, and it asks rather than blocks. Assign, verdict and reassign are lead-only; a reassignment revokes the previous generation and keeps a note of what the first worker touched; spawn is an argument array built from the roster, passing only the flags the roster names.

## Consequences

Positive: a member is a session with a boundary, a step and an inbox; a verdict expires when the tree moves; a lead never writes what it assigned; the pull needs no server-side send. Negative: shared-tree mode is not fenced against writes that bypass the hook; in-flight work at a reassignment is caught by the perimeter, not by the record; the record keeps no history of past steps, so a reviewer check reads the current assignment; and pull exists only where a host documents a prompt hook and a turn-end hook.

## Measured: the two-branch spike

Run on 2026-12-08 in a scratch repository with two hooks disabled, because the machine's global commit-msg hook refuses an unscoped message even in a throwaway tree.

- Base: `CHANGELOG.md` and `census.json` committed once.
- `worker-a` and `worker-b` each branched from the base and each regenerated both files in one commit.
- Merging `worker-a` into `main`: clean. Merging `worker-b` afterwards: **conflicted on both files**, because each branch had regenerated them from its own base.

The observation decides the rule, and it is not "merge more carefully". A generated file is a function of the tree, so a conflict in it carries no information worth merging: two half-written counts are both wrong.

## The integration rule

1. Merge one worker branch at a time, and run the project gates after each merge. The spike shows the second merge is where the conflict lands, so the gate after the first is what keeps the failure small.
2. A generated file that conflicts is **regenerated, not edited**: resolve the merge, then run the generator (`pnpm changelog`, `pnpm census`) and commit its output. Editing a conflict marker in a generated file records a number no command produced.
3. Generated files belong to the lead's integration commit. A worker never commits them, which is also what keeps two workers' staged work from meeting in one index.

## What would end this

One host-neutral protocol carries session identity, delivery and continuation, and two hosts exercise it. The team record would then hold membership and perimeter only.

## Alternatives Considered

1. A daemon that serializes claims and deliveries, which section 12 of the intercom analysis proposed and no workstream selected.
1. Worktrees only, with no perimeter check, which would leave the shared-tree mode unguarded instead of unavailable.
1. A single team file next to the code, which would make a team a repository artifact rather than machine state.
