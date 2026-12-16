# 277: Every distribution channel requires Node 24 and refuses older with one sentence

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: distribution, node, runtime, packaging
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

RuleMCP runs on Node 24 or newer and draws the wizard only on Node 26.4 or newer. A package-manager install can land on an older Node, and the first failure would otherwise come from a module or native binary stack trace that does not name the runtime.

## Decision

Every distribution channel names Node 24.0.0 as its runtime dependency and refuses to start below it with one sentence: `rule-mcp needs Node 24.0.0 or newer; this is <version>.` The CLI entry point runs the same check as the server, the Homebrew formula depends on `node@24`, the Linux installer checks Node before copying, and the bootstrap scripts keep the same floor. Node 26.4 remains the separate wizard floor.

## Consequences

The CLI exits 1 with the readable sentence before loading the server. The Homebrew formula and Linux installer fail before writing below Node 24. Docs carry the floor next to every channel.

## What would end this

The server lowers or raises its Node floor, or Wizard floor moves.

## Alternatives Considered

1. Let the runtime stack trace explain the version (rejected: it does not name Node)
1. Bundle a Node binary per channel (rejected: a binary this project cannot build for every OS)
