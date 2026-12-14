# Guided team setup from lead commands and CLI

Status: `done`
Owner: rule-mcp
Created: 2026-12-14
Reference: [intercom team](_intercom-team.md).

## Context

`/rule-lead` switches persona and reaches assignment without selecting or creating a team. The user requested an interview and `rule-mcp team setup` with the same workflow.

## Dependency graph

Depends on: none.
Feeds: `/rule-lead`, `rule-mcp team setup`, `.context/team.json` and the existing team ledger.
Shared files: `packages/mcp/core/team/`, `packages/mcp/tools/team/`, `packages/mcp/cli/_register-team.js`, `packages/mcp/core/agents/commands/_bodies-lead.js`.

```text
WS1 shared setup -> WS2 CLI and slash interview -> WS3 validation -> WS4 runtime identity -> WS5 scope and release
```

## Workstreams

### WS1 Shared setup

- [x] WS1-T1 Add failing tests, shared interview questions, validated roster persistence and team reservation. Preserve existing teams and cancel without writing.

### WS2 CLI and slash interview

- [x] WS2-T1 Add `rule-mcp team setup` and invoke the same questions after lead impersonation through the host question UI. Provide member bootstraps before assignment.

### WS3 Validation

- [x] WS3-T1 Run regression tests, guardrails, project checks and document usage. Keep agent launching and OpenCode transport outside this change.

## Decision

Share the interview fields, preview and confirmed save path between the CLI and `rule_tool_team action=setup`.
Lead command wrappers use the host question UI and the same setup action before assigning work.
Existing teams are read without changing their lead or assignments. Setup returns member bootstraps and starts no processes.
Record this structural decision as an ADR at handoff, under the default policy.

## Validation

- 130 regression tests pass across team core, public tool schema, CLI, generated commands and help parity.
- `pnpm test`, ESLint, formatting, `git diff --check` and all code guardrails pass for the changed files.
- A real terminal cancellation creates neither a roster nor a team record.
- The coverage tests are split into `_coverage.test.mjs` and `_coverage-targets.test.mjs`, both under the 150-line cap. Two pre-existing failures remain outside this change: `_help-emit.js` has 270 lines, and `_targets-sync.test.mjs` exceeds its 166-line ratchet at 185 lines.

## Follow-up correction

The owner cannot provide native session ids or project path prefixes during setup. Runtime identity must bind at join and writable scope defaults to this repository.

Setup generates logical team ids and reserves the lead with no native identity. Join binds the actual host session.
OpenCode metadata stays scoped to each request; other hosts read their runtime context.
The role scope defaults to the repository, with optional custom restrictions. Team actions and live state bypass result caching.

### WS4 Runtime identity

- [x] WS4-T1 Reserve an unbound lead, generate logical team ids, bind native identities during join and carry OpenCode request metadata. Add regression tests before implementation.

### WS5 Scope and release

- [x] WS5-T1 Default role scope to the repository, keep optional advanced prefixes, remove runtime id prompts from CLI and slash interviews, validate and refresh the installed local copy.

## Follow-up validation

- 167 regression tests pass, including native join, live team state, cache keys, CLI defaults and harness command rendering.
- All changed code passes guardrails, ESLint, formatting and `git diff --check`; the smoke test passes.
- A real CLI run saved a team without user-supplied native ids or prefixes, then bound its lead at join.
- The installed local copy and 66 command wrappers were refreshed. The previous copy remains available.
- The `_help-emit.js` and `_targets-sync.test.mjs` file-size failures listed above remain outside this correction.
