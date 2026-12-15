# 271: TokenSave behavior is discovered per capability and request-time graph work stays async

- **Date**: 2026-12-15
- **Status**: accepted
- **Tags**: tokensave, integration, ci
- **Author**: Andrea Tontini <andreatontinidev@gmail.com>

## Context

Rule MCP integrates with TokenSave releases that may expose different tools or use different on-disk layouts. A silent success envelope could report an edit that never happened, synchronous CLI calls blocked the MCP event loop, a Windows `tokensave` install on PATH was missed, and the compatibility matrix floated with the latest upstream release.

## Decision

Use the public CLI tool response as the per-capability contract. Reject a missing text item, an `isError` envelope and a negative tool payload as unavailable so the filesystem fallback owns the write. Discover the executable on PATH without a shell, accepting native and `.cmd` shims, and submit request-time graph reads, edits and index refreshes asynchronously; coalesce concurrent refreshes. Obtain version, branch and freshness through public status, and read package manifests directly. Run one checksum-pinned TokenSave matrix (v7.19.1) on pull requests that touch MCP code and on manual dispatch; no schedule keeps running it between changes.

## Consequences

Read fallbacks remain available when individual capabilities are missing. Ambiguous edit failures require the caller to reconcile the file. The adapter retains the CLI transport until a persistent process needs its own lifecycle management. The CI matrix needs a network install on three operating systems when MCP code changes; the pin keeps its cost and result stable.

## What would end this

TokenSave publishes a persistent transport with a stable lifecycle, or a release stops supporting the public tool response contract.

## Alternatives Considered

1. Keep sync CLI calls on MCP handler paths (rejected: every tool answer shares that event loop)
1. Optimize four `config` subprocess calls (rejected: one `readFileSync` answers the same manifest)
1. Track the latest TokenSave release in CI (rejected: unreviewed upstream changes alter CI cost and results)
