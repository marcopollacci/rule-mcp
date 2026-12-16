# Pending: A guardrail names the version its fix needs and is skipped below it

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: guardrails, engine, versions, cache
- **Author**: Marco Pollacci <m.pollacci@40-factory.com>

## Context

Some rules ask for something an older runtime does not have: @if needs Angular 17, replaceAll needs Node 15. On an older project the check failed and no edit could make it pass, because a rule received the code and the file name but never the version.

## Decision

A rule may declare `since`, a map from a runtime (angular, node, typescript) to the lowest major its fix needs. The engine skips the rule when the project states a lower major. Every caller of the engine passes `versions`, read from the nearest package.json, the installed package, .nvmrc or .node-version. The lowest major of a range counts. An unknown version never excuses a file. The versions are part of the cache key of every call that runs the guardrails.

## Consequences

Four rules declare `since`: angular-no-legacy-control-flow, js-node-protocol, js-prefer-replace-all and ts-no-explicit-any. A new version-dependent rule adds one line. Each check reads a few small files. Only the major is compared, so Node 14.18, which has the node: prefix, is skipped with the rest of Node 14.

## What would end this

A rule needs a minor version, or a runtime that package.json and the Node version files do not name.

## Alternatives Considered

1. Let each rule read package.json (rejected: a rule imports nothing and receives what it needs, ADR 081)
1. Keep the rules unconditional (rejected: an older project can never pass)
1. Exclude rule_tool_check from the cache (rejected: every repeat check would pay for the few rules that read a version)
