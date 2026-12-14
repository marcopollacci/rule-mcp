# 265: Let the opencode plugin own the rule-* command names

- **Date**: 2026-12-14
- **Status**: accepted
- **Tags**: opencode, commands, installer, plugin
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

opencode loads slash commands from two places: Markdown files under `command/` and the commands a plugin registers. A file command shadows a plugin command of the same name, and when opencode runs it the expanded template lands in the user turn (`$ARGUMENTS` substituted by the host). The generated `rule-mcp-help.js` plugin registered only `/rule-help`, so `/rule-adr help` reached the model as an ordinary argument and rendered the whole template in the transcript. ADR 250 recorded `helpGuard: none` for opencode on the strength of that plugin, which was only half the promise it made.

## Decision

opencode's command bodies are written to `~/.config/opencode/rule-mcp/commands` (and `<project>/.opencode/rule-mcp/commands`), a directory opencode does not scan. The generated plugin reads those files and registers every `/rule-*` name through `ctx.command.transform`. `help` is answered with `ctx.session.synthetic` before any message exists; any other text is forwarded with `ctx.session.prompt` after substituting `$ARGUMENTS`. A project copy overrides the global body at runtime, resolved from the session's own directory because `ctx.location.directory` is the server's. The sync sweeps the old `command/` directory of `rule-*` files on write, since a leftover file would keep the plugin's names dead. This amends ADR 250's rationale: opencode declares `helpGuard: none` because the plugin owns the names, not because `/rule-help` answers.

## Consequences

Positive: `/<command> help` shows only the usage block in the transcript, no template and no task run; a normal invocation still runs the command because the plugin forwards the body itself; project-level sets work per session. Negative: the help answer still costs one small turn, because `synthetic` admits input and wakes the session; an opencode process that installed while the data directory was empty keeps the empty registration until it reloads the plugin file.

## What would end this

This decision ends if opencode stops exposing `ctx.command.transform` or `ctx.session.synthetic`, or adds a native way to answer `help` before a file command expands its template.

## Alternatives Considered

1. Keep the file commands and rely on the in-body help guard: the host still puts the expanded template in the user turn before the model reads it.
1. Keep only `/rule-help <command>`: it answers usage but does nothing for `/<command> help`.
1. Write plugin commands with no data directory and embed the bodies: the bodies then drift from the renderer on every release.
