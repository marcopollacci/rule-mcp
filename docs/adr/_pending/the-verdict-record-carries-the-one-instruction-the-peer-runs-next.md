# Pending: The verdict record carries the one instruction the peer runs next

- **Date**: 2026-12-10
- **Status**: accepted
- **Tags**: intercom, team, sidecar, contract
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The sidecar plan writes the verdict shape once: the batch, the gate that ran, and one instruction for the peer. The team plan records a verdict as `{ outcome, gate, batchId, revision, by, at }`, which answers two of those three. A worker read that its gate failed and had to guess what to do about it.

## Decision

`recordVerdict` takes `next` and refuses a verdict without it. The record stores `{ outcome, gate, batchId, next, revision, by, at }`, and a failed verdict hands the instruction to the worker inside the item it appends. The record names the batch `batchId` because every adapter and screen already does, and a test holds the two vocabularies together against `VERDICT_FIELDS`, so a rename on either side fails there.

## Consequences

Positive: a verdict cannot reach a worker without saying what to do next, and the two plans describe one shape. Negative: one more required argument on the team tool, and a caller that omits it gets a refusal.

## What would end this

The sidecar plan drops the instruction from its shape, or a host demonstrates a verdict that a worker can act on without one.

## Alternatives Considered

1. Rename `batchId` to `batch` everywhere: one vocabulary, at the cost of a change through the adapter contract and every screen.
1. Let the instruction live only in the message the lead sends: the record would not answer the shape the sidecar writes.
1. Keep `next` optional: a verdict without an instruction is the state that produced the guess.
