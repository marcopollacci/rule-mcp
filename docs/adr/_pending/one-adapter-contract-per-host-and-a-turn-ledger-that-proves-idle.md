# Pending: One adapter contract per host, and a turn ledger that proves idle

- **Date**: 2026-12-08
- **Status**: accepted
- **Tags**: intercom, interop, sessions
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The sidecar worked on pi only: it read one transcript root and could prove two states, working and unknown. Five hosts document five different channels, and three of them name a session id in their hook payload. WS1 to WS6 of the intercom adapters plan were implemented on 2026-12-07.

## Decision

One module per host answers five questions: discover, observe, deliver, wake and capabilities. Observe answers only working, idle or unknown, and names its proof: hook, transcript or none. Deliver and wake each name their executor, model with exact text, server with a function, or unsupported. The turn ledger is one JSON file per session, written by host events on a temporary file and a rename. The session key travels in the hook payload or the tool argument, because the MCP server process cannot compute it. A host with no adapter answers unsupported and names docs/sidecar/outbox.md.

## Consequences

Positive: one conformance suite runs on a fake, on pi and on Claude; the screen stops guessing and prints the proof; idle becomes a provable state; a host with no adapter fails loudly. Negative: hooks must be installed per host; a working record past its window reads unknown, so a long silent turn looks unproven; delivery is model-executed on pi and Claude, so the server cannot prove a message arrived; only two adapters exist, and the rest are documented paths.

## Measured: what a hook costs

`scripts/bench/hook-lifecycle.mjs`, median of five runs on this machine on 2026-12-07, with `stop` and `session-end` added to the measured kinds.

| Hook            | Median   | Output     |
| --------------- | -------- | ---------- |
| `session-start` | 155.6 ms | 1516 chars |
| `prompt-submit` | 123.5 ms | 196 chars  |
| `structure`     | 137.1 ms | 2 chars    |
| `write`         | 127.4 ms | 2 chars    |
| `bash`          | 129.3 ms | 2 chars    |
| `stop`          | 135.9 ms | 2 chars    |
| `session-end`   | 120.5 ms | 2 chars    |

The cost is process startup, not the ledger: every hook spawns Node once, and `stop` adds roughly 6 ms over `bash` for its bounded `git rev-parse`. Two characters of output mean the hook injects no context and pays no tokens.

## How the WS4-T1 spike runs

The instrument is `scripts/bench/hook-events.mjs`. It writes a settings file whose four hooks record their payload keys, then prints the commands that use it.

```bash
node --import ./scripts/alias-hook.mjs scripts/bench/hook-events.mjs
claude --settings <printed path>   # terminal 1
claude --settings <printed path>   # terminal 2
node --import ./scripts/alias-hook.mjs scripts/bench/hook-events.mjs --watch
```

Then send a cross-session message from terminal 2 to terminal 1. What matters is whether terminal 1 records a `UserPromptSubmit` before its `Stop`. If it does, a turn started by a message is a prompt and the `Stop` record is a closed turn. If it does not, the turn started with no prompt event, and a `Stop` record stops proving `idle` at the moment the next event could have started a turn.

## Refused: the Claude inbox socket

WS7 read the "session's inbox socket" section of the cross-session messaging page on 2026-12-08. The page documents the socket path (shown by `/status` as `uds:…`, and exported to hooks and Bash as `CLAUDE_CODE_MESSAGING_SOCKET`), an optional first line `{"type":"auth","token":"…"}` with `CLAUDE_CODE_MESSAGING_TOKEN`, and a 30-second deadline for a complete line.

It does not document the message payload's fields. WS7-T2 says to stop rather than derive the format from a live socket, so no server-side `deliver` for Claude exists, and none is planned from the page as it stands.

## Open: when a Stop record stops proving idle

WS4-T10 is unresolved because its spike (WS4-T1) has not run. A cross-session message or an idle notice may start a turn with no `UserPromptSubmit` event, and a `Stop` record then proves a turn that already ended. Until the spike runs, the conservative rule holds: a `working` record with no event for 30 minutes reads `unknown`, and a `Stop` record keeps proving `idle` until the next event. Running the spike sets the real rule, and the benchmark of WS4-T11 sets its cost.

## What would end this

A host-neutral protocol that carries session identity, delivery and delivery confirmation is exercised on two hosts. ACP is the candidate, and the three tier adapters would collapse into one.

## Alternatives Considered

1. Per-host if branches inside the sidecar body, which is what the first run had and what the plan replaced.
1. A resident daemon as the coordinator, which section 12 of the analysis proposed and no workstream selected.
1. Walking the process tree to find the session id, refused because a hook runs under a shell and the walk differs per platform.
