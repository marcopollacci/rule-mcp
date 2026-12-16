# 279: Intercom adapter evidence stops at the owner action and stale Stop records expire

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: intercom, adapters, evidence, decision
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

Group E closes the intercom adapters plan. Its unit and conformance suites pass for pi, Claude, Codex, OpenCode and the pull-only Copilot adapter. Four open steps ask for live evidence: a two-session Claude hook spike, a real Codex pair, a real OpenCode pair and a real Copilot worker. The plan's owner-actions table says an agent must not open those live chats. Two other steps depend on written protocol facts. The Claude inbox socket payload is undocumented. OpenCode needs Streamable HTTP at `/mcp`, while the daemon serves SSE at `/sse`.

## Decision

The agent records the findings and the refusals instead of inventing live evidence.

1. A `Stop` record proves `idle` only for `STALE_AFTER_MS` (30 minutes). A stale `working` or `idle` record reads `unknown`, with its age. This is the conservative rule for WS4-T10 while WS4-T1 remains an owner action. An inbound message can start a Claude turn without a tracked prompt event.
2. WS7-T3 and WS7-T4 are refused. WS7-T2 found the inbox socket payload undocumented, so there is no server `deliver`. Claude keeps `SendMessage` as a model instruction. `notify_when_idle` stays a separate model instruction.
3. WS11-T9 keeps the OpenCode adapter opt-in through `RULE_MCP_OPENCODE_URL` and keeps the host row on the API. The remote matrix stays unchanged. OpenCode needs Streamable HTTP at `/mcp`, the daemon serves SSE at `/sse`, and no `/mcp` test exists. OpenCode stays out of `remoteModeAgents`.
4. WS13-T9 keeps the `LOOKED_AT.copilot` row with GitHub Copilot CLI 1.0.103. The row names the two hook outputs and the pull-only fact. No `CHANNELS` row is added until the real worker in WS13-T10 is recorded.
5. WS4-T1, WS9-T9, WS11-T10 and WS13-T10 stay open owner actions. Every unexercised capability remains `unsupported` in the adapter rows.

## Consequences

The code, tests and docs state the real evidence. A stale Stop record never proves idle. Group E waits for the owner to run the live pairs, or to accept these refusals in place of the live evidence. No adapter claims a live pair or a server send it did not exercise.

## What would end this

An owner runs one live pair per host and records the evidence. A published Claude socket payload or OpenCode `/mcp` path could also change the refused decisions.

## Alternatives Considered

1. Invent live evidence from fake adapters (rejected: a fake proves the contract, not a host)
2. Treat an undocumented socket payload as discoverable from a live socket (rejected: WS7-T2 and ADR 260 forbid deriving the format)
3. Let an idle Stop record keep proving idle forever (rejected: a message can start a turn with no prompt event)
