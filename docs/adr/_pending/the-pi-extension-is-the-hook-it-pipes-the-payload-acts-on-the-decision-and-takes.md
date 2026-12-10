# Pending: The pi extension is the hook: it pipes the payload, acts on the decision, and takes the session key from the runtime

- **Date**: 2026-12-10
- **Status**: accepted
- **Tags**: intercom, pi, hooks, guard
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

pi has no hook document and no hook payload, so this project generated an extension and no installer wrote it. The generated text also called `guard --send <kind>` with no input, so the guard read an empty stdin and every call was a pass-through. Three host payloads were unread for the same reason: pi sends `input`, Copilot sends `toolArgs.path`, and a Codex Apply Patch names its files inside the patch text. The perimeter and the structural guard therefore saw nothing on those hosts.

## Decision

`installAgent({ agent: "pi" })` writes `rule-mcp-guard.js` and the uninstall removes it. The extension pipes the event and the session identity through `spawnSync`, and it acts on the answer: a `deny` becomes `{ block: true, reason }`, an `ask` reaches a person through `ctx.ui.confirm`, and a host with no prompt passes through with a notice instead of hanging. Five events cover bash, write, session start, prompt submit and the settle boundary. `filePathsOf` reads `file_path`, `path`, `input.path` and every `*** Update File:` line, and resolves a relative path against the session root. The session key comes from `ctx.sessionManager.getSessionId()`, so a persona and a team record are keyed by session rather than by project.

## Consequences

Positive: pi has a bash guard, a write guard, a perimeter, a pull and a session key; a patch's several files are each checked; an ask reaches a person where the host can ask. Negative: the extension now runs a subprocess at every tool call and every prompt, so a slow guard delays the turn; the `timeout` of ten seconds bounds it.

## What would end this

pi documents a hook document or a payload of its own, or a run shows that the extension's subprocess cost dominates a session's latency.

## Alternatives Considered

1. Wait for a pi hook document: none is documented, and the host ships extensions for exactly this.
1. Keep the guard call payloadless and accept that pi is unguarded: a guard that never sees a command is worse than a guard that says so.
1. Read the file path from the patch only on Codex: pi and Copilot would stay unguarded, which is the defect this record removes.
