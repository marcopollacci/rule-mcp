# Pending: OpenCode joins the peer registry only with an explicit URL, because its CLI cannot carry a status

- **Date**: 2026-12-10
- **Status**: accepted
- **Tags**: intercom, opencode, peers
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

OpenCode's adapter was written and tested, and the default registry never built it: it needs a base URL, the background service picks its port at start, and no page documents a default. The owner asked for two paths, a CLI shell-out and an explicit variable. The shell-out does not work: on this machine `opencode api` answers exit `0` on an HTTP 400 and prints `HTTP 400 Bad Request` as a text line after the body, so an adapter over it would read a refusal as success and lose the 409 that proves a prompt id was not reused.

## Decision

`RULE_MCP_OPENCODE_URL` names the server. With it, `defaultAdapterRegistry` builds the OpenCode adapter over HTTP, so every call keeps its status. Without it the host resolves to no adapter, `rule_tool_state host=opencode` answers `unsupported`, and the outbox is the fallback. The variable is documented in the environment page and the census counts it.

## Consequences

Positive: a real channel with real status codes, no new transport to trust, and a refusal that names the reason. Negative: the operator must supply the URL, and a forgotten variable looks like an unsupported host.

## What would end this

OpenCode documents a default endpoint or its CLI grows a machine-readable status, at which point the URL stops being necessary.

## Alternatives Considered

1. Shell out to `opencode api`: rejected on the exit-`0` evidence above.
1. Read the port from `lsof` or a log: a guess at a runtime detail, which this repository forbids for a channel.
1. Leave the host out entirely: the adapter exists and is tested, so a caller with a URL gains a working channel and everyone else is told the truth.
