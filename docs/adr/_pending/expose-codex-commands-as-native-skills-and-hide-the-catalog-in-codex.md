# Pending: Expose Codex commands as native skills and hide the catalog in Codex

- **Date**: 2026-12-11
- **Status**: accepted
- **Tags**: installer, codex, skills, commands
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

Codex CLI 0.177.0 hid custom prompts. The user requested native command skills and no catalog families in the Codex selector. Shared catalog roots are also used by other hosts, and catalog entries can be symlinks into this checkout.

## Decision

Generate the command set as `SKILL.md` files under `~/.codex/skills/rule-commands/<name>`. Manage a bounded block of [[skills.config]] entries in the Codex user configuration. Disable catalog and persona skills by name. Hide legacy command copies by path, including real paths behind symlinks. Keep shared catalog files intact. Migrate deprecated rule prompt files, preserve foreign prompts and configuration, and remove only the managed block during uninstall. Remove the block before rewriting the MCP TOML table so reinstall cannot consume its opening marker.

## Consequences

Codex exposes native invocations such as $rule-check and $rule-handoff. The local Codex skills/list check reports 22 enabled rule commands, 83 disabled catalog skills, and no load errors. Other hosts retain their catalog files. Configuration changes require restarting existing Codex sessions. Focused regression tests cover native rendering, catalog visibility, symlinks, dry runs, selection, reinstall, and uninstall.

## What would end this

This decision expires if Codex stops discovering native skills in its user skill root or changes the documented name/path enablement semantics.

## Alternatives Considered

1. Continue generating deprecated ~/.codex/prompts/*.md files, which the installed CLI did not expose.
1. Write native commands into ~/.agents/skills, which also exposes them to other hosts and collides with catalog entries.
1. Delete catalog skills from shared roots, which would remove them from other hosts.
