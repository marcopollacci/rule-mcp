# 274: Purge stays state-only and uninstall sweeps the hosts

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: install, uninstall, cli, decision
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

`--purge` deletes state that no agent config points at, while host directories hold generated files whose markers prove this project wrote them. A user can read "purge" as "everything", and a purge that leaves a loading extension behind is a promise the tool does not keep. The uninstall path already knows every host record and can sweep marked files whether the host config still names the server or not.

## Decision

Keep `--purge` limited to rule-mcp state: the runtime home `~/.rule-mcp/`, the legacy configuration directory `~/.config/rule-mcp/` and the compiled-code cache `~/.cache/rule-mcp/compile-cache`. It never removes an agent directory. The uninstall command sweeps the generated files every host record declares, configured or not, and deletes only files carrying the generated marker; `rule-mcp doctor` reports leftovers and names `rule-mcp uninstall --agent <host>`. `tokensave.ts` is reported with its `tokensave uninstall --agent pi` owner and is never removed by rule-mcp.

## Consequences

`rule-mcp uninstall --purge` cannot leave a generated extension behind: the same run sweeps hosts before purging state. A user who runs only `--purge` keeps agent files and must run uninstall to remove them; the docs state that boundary. User-authored files with a generated name but no marker survive and are reported.

## What would end this

A product decision makes purge own agent directories too, or a host writes generated files without the marker. Reopen the decision and update the docs and tests.

## Alternatives Considered

1. Make `--purge` also delete every host directory (rejected: it would delete user-authored config and files this project does not own)
1. Sweep only hosts whose config still names the server (rejected: a cleaned config left extensions behind)
1. Let rule-mcp delete `tokensave.ts` (rejected: another tool owns that file)
