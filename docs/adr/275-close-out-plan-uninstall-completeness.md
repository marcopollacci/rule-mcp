# 275: Close out plan _uninstall-completeness

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: docs, closeout, plan, uninstall, cli
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The plan record docs/plans/_uninstall-completeness.md had every checkbox closed: an uninstall removed the MCP entry and generated files, and doctor reported leftover files. The source file was deleted after the group B release.

## Outcome

- WS1 added the per-host `files` declaration and generated-file markers. Pi prompt/extensions, the opencode plugin, Claude commands and all native-hook files are covered.
- WS2 made uninstall sweep every declared host file whether or not its config still names the server. Only marked files are removed; unmarked user files survive and are reported. The second run is a no-op that names the verified absent files.
- WS3 added the doctor Host files section: absent, present unmarked or present marked per host, with the `rule-mcp uninstall --agent <host>` command. A present `tokensave.ts` is named with its `tokensave uninstall --agent pi` owner without deleting it.
- WS4 corrected the agent removal label, documented the purge scope (runtime home, legacy config, compile cache, no agent directory), and recorded ADR 274.
- WS5 added the hermetic fixtures and doctor assertions.
- WS6 released v0.4.0 at f7acfd5969419735d3435029cb7e78932fb914fa; CI run 49690329244 and Release run 49690329171 succeeded.

## Decision

Fold the record into this ADR and delete the source plan file. The full text stays in git history.

## Consequences

docs/plans/_uninstall-completeness.md is gone from the tree and plan-of-plans.md carries no active row or open-step text for it. Group C follows.

## What would end this

Uninstall completeness returns: a declared file is left behind by an uninstall or an unmarked user file is removed.

## Alternatives Considered

1. Keep the plan active with no open steps (rejected: completed plans leave the active index)
1. Leave the stale row and open-step text in plan-of-plans.md (rejected: the queue must match the files)
