# Pending: Use TokenSave public tool responses for compatibility

- **Date**: 2026-12-02
- **Status**: accepted
- **Tags**: tokensave, integration
- **Author**: Andrea Tontini <andreatontinidev@gmail.com>

## Context

Rule MCP integrates with TokenSave releases that may expose different tools or use different on-disk layouts.

## Decision

Use the public CLI tool response as the per-capability contract. Obtain version, branch, and freshness through public status. Submit request-time graph reads and refreshes asynchronously, and verify edits before reporting success.

## Consequences

Read fallbacks remain available when individual capabilities are missing. Ambiguous edit failures require the caller to reconcile the file. The adapter retains the CLI transport until a persistent process needs its own lifecycle management.

## What would end this

The assumption this leans on, and the observation that would make it wrong.
