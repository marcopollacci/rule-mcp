# 278: The intercom channel table is a citation table

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: intercom, sidecar, channels, citations, docs
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

`/rule-sidecar` names the mechanism each host uses to reach another chat. A row that guesses sends a person to a tool the host does not have. The channel table in `packages/mcp/core/agents/_intercom-hosts.js` records a URL for every channel and a page-and-finding for every host whose documentation was opened. Earlier research left three hosts unreachable and six barely searched.

## Decision

The channel table is a citation table, not a compatibility claim. A `CHANNELS` row needs a page that loaded and names the mechanism. A host with no page is a `LOOKED_AT` row, never a guess, and gets the `docs/sidecar/outbox.md` fallback.

The 2026-12-16 evidence sweep resolved the open rows:

- Zed: `https://zed.dev/docs/ai/external-agents` says External Agents integrate through the Agent Client Protocol in the Agent Panel and Threads Sidebar; Zed hosts the thread and documents no chat-to-chat messaging.
- Cursor: `https://cursor.com/docs` redirects to `https://docs.grok.com/build`, which documents the Grok Build Agents Window and terminal ACP for editors; no cross-session messaging appears.
- Antigravity: `https://antigravity.google/docs/getting-started/?tab=cli` documents installing `agy`, Remote Agents and Remote Control; no cross-session messaging appears.
- Qwen, Vibe, Grok, Kimi and Kilo: each was searched on its own documentation page and records what it found; none documents messaging between two local chat sessions.

ACP is a client-to-agent protocol, not an intercom channel. The spec overview (`https://agentclientprotocol.com/protocol/v1/overview`) defines a client editor driving an agent process (`session/new`, `session/prompt`, `session/cancel`). Devin exposes `wss://api.devin.ai/acp/live`, Zed hosts External Agents over ACP, and Grok Build names ACP for editors. No second host documents a chat-to-chat send over ACP, so it stays a note in `ACP_FINDING`, not a `CHANNELS` row, until a send is exercised.

The sidecar command says what it does and what it does not do: it reads the peer's last finished batch and sends one verdict over its harness channel; it writes nothing outside `docs/sidecar/` and it does not run the peer's next step.

## Consequences

`LOOKED_AT` has no `unreachable` or `not searched` rows. The channel test rejects silent or stale rows and keeps ACP as a finding. The sidecar page in `docs/18-personas.md` states its write boundary and says it does not run the peer's next step.

## What would end this

A host publishes a verified chat-to-chat send (including ACP) or an external agent changes a documented channel; reopen the row and exercise the send before adding it.

## Alternatives Considered

1. Keep ACP as a guessed channel row (rejected: a client-editor protocol is not a verified chat send)
1. Leave unreachable rows as unknown (rejected: a second pass repeats the same dead end)
1. Treat a docs URL as proof of compatibility (rejected: a citation is a starting point, not a tested adapter)
