# 269: Retire the bundler family plan into the toolchain record

- **Date**: 2026-12-15
- **Status**: accepted
- **Tags**: plans, toolchain, bundler, skills
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The cross-skill plan docs/plans/skills/toolchain/_bundler-family.md carried the shared contract for Vite, Rspack and Parcel. All six boxes were ticked and the five guardrails shipped in skills/rule-toolchain/guardrails/. The file still sat in the skills graph as an in-progress node and as the edge target for rule-toolchain, so the catalog pointed at a finished working paper.

## Decision

Retire the plan into this ADR and delete the source file. The shared contract lives in the rule-toolchain skill and its plan; vite, rspack and parcel keep inherits: [rule-toolchain] and point at this record instead of the deleted plan. Remove the bundler-family node from the skills-plan stage table, progress table and graph, and remove the edge from the rule-toolchain plan.

## Consequences

The skills graph has one fewer node and no dangling reference. The bundler contract stays in the shipped guardrails and the toolchain plan; its history stays in git. The rule-toolchain and three bundler plans cite this ADR for the family ownership.

## What would end this

The bundler family contract changes or the rule-toolchain skill stops owning the shared bundler rules.

## Alternatives Considered

1. Keep the plan as an active node and point it at the shipped guardrails
1. Move the contract into each bundler plan and delete the shared record
