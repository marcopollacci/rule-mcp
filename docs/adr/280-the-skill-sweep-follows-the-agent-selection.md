# 280: The skill sweep follows the agent selection

- **Date**: 2026-12-21
- **Status**: accepted
- **Tags**: installer, skills, commands, selection, decision
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

A reinstall of rule-mcp without Claude Code selected still left 83 `rule-*` slash commands in Claude Code. The entries were symlinks in `~/.claude/skills`, written by an older install that mirrored the catalog through `installNativeSkills`, which ran on every skills install regardless of the selected agents. Uninstall swept every root regardless of the selection, so the two sides disagreed with the agent choice the wizard already collects.

## Decision

A skills write follows the agent selection, and so does a sweep.

1. `installNativeSkills` is deleted. The bundled skill step writes `~/.agents/skills` only.
2. `skills install --agent <list>` sweeps every `rule*` entry from the skills roots of the agents outside the list. Without `--agent` it sweeps nothing.
3. `skills uninstall --agent <list>` sweeps the central catalog plus the skills roots of the listed agents. Without `--agent` it still sweeps every known root.
4. The install and uninstall plans pass their agent list through, so the wizard sweep matches the selection the user made.
5. The sweep is bounded by the installer namespace: `caveman`, `compress` and any hand-written skill stay.

## Consequences

An agent left out of the install carries no `rule-*` skills, whatever an older release wrote. An agent left out of the uninstall keeps its skills. ADR 017 (native Claude Skills integration) is superseded, and the skills roots are per agent in `skills-install/_agent-roots.js`.

## What would end this

An agent reads rule-mcp skills from a shared root that the selection does not name, or the installer stops owning the `rule-` namespace.

## Alternatives Considered

1. Sweep only Claude (rejected: the same leak exists for every agent left out of the selection)
2. Gate the mirror on Claude being a selected agent (rejected: the user wants no `rule-*` skills in Claude at all)
3. Wipe the whole skills root (rejected: it deletes skills the user wrote)
