# 283: Live impersonated peers use connection process evidence

- **Date**: 2026-12-21
- **Status**: accepted
- **Tags**: sessions, peers, personas
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The user needs impersonated peers with an active process in the same folder, without team membership. Persona records and historical transcripts do not prove live presence. The user approved this structural change.

## Decision

Register the native session ID and host after successful persona selection through an MCP connection. Save persona or sidecar mode. Bind each presence record to that connection, its MCP server PID, and the process birth identity. List peers only in the same canonical folder while their persona exists and the process identity matches. Exclude explicitly ended sessions. Remove only the closing connection's records on SDK disconnect. Ignore leftover records from dead or reused PIDs. Expose discovery through rule_tool_state with peers=true. Report proof as mcp-connection and label the PID as MCP PID. This proves the connection process is alive; it does not prove a dedicated host process for each native chat.

## Consequences

Idle connections do not expire because of turn age. Turn state remains unknown when hooks cannot prove it. Folder aliases resolve to one folder; linked worktrees remain separate. Shared runtimes can register several native sessions on one connection. Existing sessions must select their persona again through the refreshed MCP connection. No dependency or installer changes are required.

## What would end this

A host supplies authoritative per-native-session process and close evidence. That evidence can replace connection-level presence for that host.

## Alternatives Considered

1. Treat saved personas, recent hooks, or historical transcripts as live presence. Rejected because none proves a current process.
1. Require team membership for discovery. Rejected because persona and sidecar sessions must work without teams.
1. Add a heartbeat daemon. Rejected because the existing MCP lifecycle and OS process identity provide the required connection evidence.
