# 05 - Pair: one Codex worker and one cross-host lead, both directions

Status: `ready to run`. Plan: [`_intercom-adapters.md`](../plans/_intercom-adapters.md) WS9-T9,
[`_intercom-team.md`](../plans/_intercom-team.md) WS10.

## What this proves

- A Codex session is addressed by the UUID inside its project, never by a title.
- The lead nudges the worker with `codex queue --thread <uuid> --message <text>`.
- The exit status of the queue command proves queueing only, never activation.
- `--resume` reads `unconfirmed` even when the subprocess exits zero.
- The worker pulls its ledger item at `UserPromptSubmit` and at `Stop`.
- The pair works in both directions: the cross-host lead nudges Codex, and Codex nudges a
  worker on another host.

## Prerequisites

| Item                       | What to check                                                                  |
| -------------------------- | ------------------------------------------------------------------------------ |
| Codex installed            | `codex --version`, `codex queue --help`                                        |
| Codex hooks installed      | `rule-mcp install --agent codex`, then `codex` and `/hooks` to trust them once |
| A Codex session to address | `codex` in the repository; `codex agents` lists the sessions and their UUIDs   |
| rule-mcp in the other host | Claude Code or pi, configured and with its hooks trusted                       |
| Ledger directory           | `ls ~/.rule-mcp/state/turns/` shows a file per session                         |

Owner actions before the run:

1. Trust the hooks once inside Codex (`/hooks`). An untrusted hook does not run, and it looks
   exactly like a member that never receives anything.
2. Choose the Codex sandbox and approval policy for the worker. A worker writes; a reviewer
   reads. Never bypass a prompt.
3. Name the other host's session yourself. A generated name changes mid-session and a name is
   the address.

## Open the harnesses

```sh
# terminal 1 - the Codex worker, inside the repository under test
codex

# terminal 2 - the lead, same directory, in Claude Code or pi
```

## The script

| #   | Where | Type                                      | What must happen                                                   |
| --- | ----- | ----------------------------------------- | ------------------------------------------------------------------ |
| 1   | Codex | `/hooks` once                             | the rule-mcp hooks are trusted                                     |
| 2   | Codex | run one small real task, end the turn     | the `Stop` hook writes `idle` for that UUID                        |
| 3   | lead  | `rule_tool_state peer=<uuid> host=codex`  | state reads `idle` with a `proof`, never `unknown`                 |
| 4   | lead  | `rule_tool_state peer=<name> host=<host>` | the other host's session is found by its name                      |
| 5   | lead  | queue one nudge, no `--resume`            | `codex queue` exits zero; the ledger carries one new item          |
| 6   | Codex | next `UserPromptSubmit` or `Stop`         | the member pulls the item and reports it                           |
| 7   | lead  | `rule_tool_team action=acknowledge`       | the item moves from `delivered` to `acknowledged`                  |
| 8   | Codex | send the other direction                  | a worker on the other host receives the item and pulls it          |
| 9   | both  | end both turns                            | both directions carry one item, and the ledger matches the batches |

## What to look at

```sh
# the Codex worker's state as the server sees it
rule-mcp tools call rule_tool_state --json '{"peer":"<uuid>","host":"codex","projectDir":"'$PWD'"}'

# the ledger the hooks wrote for both sessions
ls ~/.rule-mcp/state/turns/*

# what one queue run proved
codex queue --thread <uuid> --message "read your ledger item"
```

A queue run that exits zero proves `queued: true`. Activation stays `unconfirmed` unless the
member is seen working. A screen that says `idle` with `proof: none` is a failure, not a pass.

## Pass / fail

Pass when items 3, 4, 6, 7 and 9 hold, and the number of delivered items equals the number of
batches.

Fail when:

- the worker never reads `idle` after its turn → the hooks are not installed or not trusted;
- `codex queue` accepts a title instead of a UUID → the adapter regression, stop and report;
- the worker receives the item twice → two envelopes for one batch;
- `--resume` reports `activated` on exit zero → the activation field regressed.

## Evidence to keep

Save, under `docs/intercom-tests/runs/<date>-05/`:

- the two `rule_tool_state` outputs, one per host;
- the `Stop` record of the Codex worker from `~/.rule-mcp/state/turns/`;
- the `codex queue` output of the nudge, with its exit status;
- the first line of every item the worker received, in both directions;
- the versions: `codex --version`, `rule-mcp --version`, and the other host's version.

## Known limits

- `codex queue` proves queueing only. Activation stays a separate, unconfirmed field.
- The queue command passes no approval flag on purpose. A member that cannot write is a
  finding, not something the lead forces.
- Codex is WS9 in `_intercom-adapters.md` and WS10 in `_intercom-team.md`. One host, two
  numbers; the owner decides whether to renumber.
