# Pending: The installer writes no commit attribution, and every agent keeps its own default

- **Date**: 2026-12-10
- **Status**: accepted
- **Supersedes**: [220]
- **Tags**: installer, attribution, cli
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

ADR 220 modelled attribution as one row per agent: a documented file, key and value per host. Only two rows were ever documented. One of them wrote `attribution: false` into a Claude settings file, which hides a commit trailer and a pull-request line that most users never asked to change. The dimension also carried a wizard screen, two CLI flags, a table of twenty-three rows, and a writer with its own invariants. All of it existed to change a vendor default on the user's machine during an install.

## Decision

The installer owns no attribution. Delete `_attribution.data.js`, `_attribution.js`, `_task-attribution.js`, the wizard screen, `--attribution`, `--attribution-agent`, the manifest dimension and the tests. An install writes MCP configuration, instruction files, command files, hooks and services; it writes no commit or pull-request setting in any host.

## Consequences

Positive: no install edits a setting that shapes someone else's commit history. The wizard asks one question fewer, and the CLI has two flags fewer. Negative: a user who wants the trailer hidden sets it in the host's own settings, and this project no longer documents which key does that.

## What would end this

A host documents an attribution control that an install must set to satisfy a compliance requirement, or a test shows that a fresh install produces an attributed commit the user did not configure.

## Alternatives Considered

1. Keep the table and write nothing by default, so only an explicit ask changes a value: the flags and the screen stay, for a setting used by almost nobody.
1. Keep only the Claude row: a one-vendor switch inside a multi-vendor installer is the shape ADR 220 removed.
1. Write the documented key on every install: it changes a default the user did not open.
