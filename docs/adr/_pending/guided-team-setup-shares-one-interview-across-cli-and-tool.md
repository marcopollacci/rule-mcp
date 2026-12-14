# Pending: Guided team setup shares one interview across CLI and tool

- **Date**: 2026-12-14
- **Status**: accepted
- **Tags**: team, cli, commands, installer
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

Lead commands and the CLI needed a roster, but the interview asked the owner for native session ids and project path prefixes that only the host runtime knows. Existing team records must survive and setup must not start processes or write into the server cwd.

## Decision

Share one interview, preview and confirmed save path between `rule-mcp team setup` and `rule_tool_team action=setup`. Reserve an unbound logical lead with a generated team id, bind native identities at join, and scope roles to the explicit repository with optional advanced writable prefixes. Require an explicit repository so setup never writes into the server process cwd. Read old state keys as fallback when the repository key changed.

## Consequences

One roster and one validation path serve the CLI and every host command. Setup writes only on confirmation and starts no process. Old state records stay readable. Callers of `rule_tool_team` must pass an explicit `repository`; server cwd is never used.

## What would end this

Hosts expose a reliable native session identity and project path in the tool request itself, or team setup no longer runs from both the CLI and the tool.

## Alternatives Considered

1. Ask the owner for native ids and prefixes in the interview
1. Write a separate CLI-only setup path
