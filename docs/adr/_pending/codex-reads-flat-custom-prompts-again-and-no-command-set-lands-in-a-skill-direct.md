# Pending: Codex reads flat custom prompts again, and no command set lands in a skill directory

- **Date**: 2026-12-10
- **Status**: accepted
- **Tags**: installer, commands, codex, skills
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

ADR 170, amended on 2026-10-25, moved the Codex command target to `$HOME/.agents/skills`, one `SKILL.md` directory per command. That directory is also the skill root every other host scans. pi read the same twenty-one commands twice: once as prompt files in its own directory, once as skills it discovered in the shared one. Detection matched on `~/.agents`, so a machine that merely had that directory counted as a Codex install.

## Decision

Codex writes flat Markdown custom prompts in `~/.codex/prompts`, read as `/prompts:<name>`. `$HOME/.agents/skills` becomes a legacy target: a sync only sweeps it, so the directories an earlier release wrote are removed and never rewritten. Detection follows `~/.codex` alone. A skill directory is written only where a host documents it as its own skill root: Copilot in `~/.copilot/skills`.

## Consequences

Positive: one command surface per host, and the shared agents directory holds only what a user or a skill manager put there. Negative: an existing Codex install sees its commands move on the next sync, and the sweep deletes the old directories.

## What would end this

Codex documents a command location of its own that is neither `~/.codex/prompts` nor a shared skill root, or `~/.agents/skills` stops being a skill root for every host.

## Alternatives Considered

1. Teach pi to ignore the shared directory: pi's skill roots are its own, not this repository's.
1. Write the commands into a namespaced subdirectory: hosts would need to discover a path no page documents.
1. Drop the Codex command files and keep only MCP prompts: the bare `/rule-*` surface is lost on the host that reads files.
