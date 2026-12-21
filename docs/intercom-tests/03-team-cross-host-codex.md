# 03 - Team with Codex: the native queue and the pull ledger

Status: `ready to run`. Plan: [`_intercom-adapters.md`](../plans/_intercom-adapters.md) WS9,
[`_intercom-team.md`](../plans/_intercom-team.md) WS10.
Run [02](02-team-claude-lead-pi-workers.md) first: this file adds one host, it does not replace the team.

> Status 2026-12-09: every step is `ready` after a clean reinstall. `rule_tool_team action=acknowledge` exists and
> moves an item from `delivered` to `acknowledged`; a patch's several files are read, so a Codex write outside the
> prefixes is asked even when only one line of the patch names it.

## What this proves

- A Codex session is addressed by its UUID inside its project, never by a title.
- The lead nudges it with `codex queue --thread <uuid> --message <text>`, and the exit status proves
  queueing only.
- `--resume` is a separate activation that warns and still exits zero when it fails, so it reads
  `unconfirmed` and never `activated`.
- The member pulls its ledger items at `UserPromptSubmit` and at `Stop`, through Codex's own hooks.
- The durable payload is the ledger item, not the message: the nudge only says "go read".

> Role swapping: the capability table in [02](02-team-claude-lead-pi-workers.md#which-harness-can-take-which-role) says which host can be a lead, a worker, a reviewer or a gate. A Copilot session can never be the one that sends.

## Prerequisites

| Item                           | What to check                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------ |
| Codex installed                | `codex --version` (0.174.0 at the time of writing), `codex queue --help`       |
| Codex hooks installed          | `rule-mcp install --agent codex`, then `codex` and `/hooks` to trust them once |
| A codex session to address     | `codex` in the repository; `codex agents` lists the sessions and their UUIDs   |
| rule-mcp in the lead's harness | the lead is Claude or pi, already configured by file 02                        |

Owner actions:

1. Trust the hooks once inside Codex (`/hooks`). A non-managed hook does not run before that trust,
   and an untrusted hook looks exactly like a member that never receives anything.
2. Choose the Codex sandbox and approval policy for the worker. The queue command passes no approval
   flag on purpose: a member that cannot write is a finding, not something to force from the lead.
   The owner's decision for the other hosts applies here too: a worker writes (`acceptEdits` on Claude),
   a reviewer reads (`plan`), and nothing bypasses a prompt.

### How a command is invoked in each harness

The same `/rule-*` body reaches every host, but each host names it its own way and reads
`$ARGUMENTS` only where it substitutes. Verified against the command targets this build writes.

| Harness     | Inside it                      | What the installer writes                 | Note                                            |
| ----------- | ------------------------------ | ----------------------------------------- | ----------------------------------------------- |
| Claude Code | `/rule-lead architect`         | `~/.claude/commands/rule-lead.md`         | substitutes `$ARGUMENTS`                        |
| pi          | `/rule-lead architect`         | `~/.pi/agent/prompts/rule-lead.md`        | the same body, through the prompt-template path |
| Codex CLI   | `/prompts:rule-lead architect` | `~/.codex/prompts/rule-lead.md`           | Codex namespaces its prompt directory           |
| OpenCode    | `/rule-lead architect`         | `~/.config/opencode/command/rule-lead.md` |                                                 |
| Copilot CLI | `/rule-lead architect`         | `~/.copilot/skills/rule-lead/SKILL.md`    | a skill, invoked by its name                    |
| VS Code     | `/rule-lead`                   | prompt files                              | only when that target is installed              |

The same actions from a terminal, in any directory, without a harness:

```sh
rule-mcp tools list                                      # every tool this build serves
rule-mcp tools call rule_tool_team --json '{"action":"..."}'
rule-mcp team status --team <teamId> --dir .
rule-mcp team spawn  --team <teamId> --dir . --dry-run
```

## Open the harnesses

```sh
# terminal 1 - the lead
cd ~/Projects/<repo>
claude -n lead --session-id "$(uuidgen)"

# terminal 2 - the Codex member, in its own worktree
git worktree add ../wt-codex -b feat/codex
cd ../wt-codex && codex
```

Take the member's UUID from `codex agents`, or from the rollout under `~/.codex/sessions`. The roster
records it:

```json
{
  "members": [{ "name": "codex-worker", "role": "backend", "host": "codex", "isolation": "worktree", "sessionId": "<uuid>" }]
}
```

## The script

| #   | Where | Type                                                                                | What must happen                                                                       |
| --- | ----- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1   | lead  | `action=create` with the Codex member                                               | the member is reserved with no native session yet                                      |
| 2   | Codex | `/hooks` once, then send one prompt                                                 | the hooks run; the member records `session-start` under its own session id             |
| 3   | Codex | `action=join` with the UUID from `codex agents`                                     | the member binds; a title instead of a UUID is refused with the reason                 |
| 4   | lead  | `action=assign` a step to `codex-worker`                                            | the assignment carries the prefixes and the plan step                                  |
| 5   | lead  | the delivery nudge: `codex queue --thread <uuid> --message "read ledger item <id>"` | exit 0; the screen shows the item as `delivered`, not `completed`                      |
| 6   | Codex | its next prompt                                                                     | `UserPromptSubmit` injects the item id and its first line, and moves it to `delivered` |
| 7   | Codex | acknowledge with `action=acknowledge`                                               | the item becomes `acknowledged`; reading the line was not the acknowledgment           |
| 8   | Codex | `action=submit` at the end of the step                                              | the submission carries the evidence path and the changed paths                         |
| 9   | lead  | hand it to the reviewer, then integrate                                             | as in file 02                                                                          |
| 10  | lead  | `action=spawn` for a second Codex worker                                            | the answer is a command for the lead to run, never a start of its own                  |

Step 5 is where a run usually goes wrong. `codex queue` proves the message was accepted; the ledger
alone proves the member read it. A `queued` send is not persisted across a Codex restart, so a retry
after a crash is expected, not a bug.

## What to look at

```sh
codex queue --thread <uuid> --message "read ledger item itm_0001" --json   # what the lead runs
rule-mcp team status --team <teamId>                                       # item states and ages
ls ~/.codex/sessions                                                     # the rollout the UUID names
```

A member whose item stays `pending` past ten minutes is `undelivered` on the screen, with its age.
That is the signal to check the hook trust before anything else.

## Pass / fail

Pass when steps 3-8 hold and the item moves `pending → delivered → acknowledged → completed` with no
state skipped. Fail when:

- a title resolves to a session: only an exact UUID may;
- `--resume` is reported as activation: a warning plus exit 0 is `unconfirmed`;
- the member's own hooks never fire: trust is missing, and the run must stop there;
- the lead sends the instruction text in the nudge instead of the item id: the ledger is the payload,
  the message is only a doorbell.

## Evidence to keep

Under `docs/intercom-tests/runs/<date>-03/`:

- `codex --version` and `codex queue --help`;
- the rollouts of the member's session (`~/.codex/sessions`, the one its UUID names);
- the ledger item with each state and the time it changed;
- the `unconfirmed` activation output, verbatim;
- the queue exit status for the accepted nudge and for a rejected one.

### What to log, and what the MCP telemetry does not carry

`rule-mcp tools call rule_tool_stats` reads the local telemetry: one event per MCP call with `ts`, `tool`,
`durationMs`, `ok`, `cacheHit`, `routedSkill` and `guardrailFailures`. It proves **which tools ran and when**,
which is how you line a run up in time. It does not carry arguments, team ids, item ids or message text, so it
cannot tell you what the intercom did: that is in the state directory and the transcripts.

Keep these, and they answer the rest:

| What                 | Where                                                             | What it proves                                        |
| -------------------- | ----------------------------------------------------------------- | ----------------------------------------------------- |
| team record          | `~/.rule-mcp/state/team/<project>/<id>.json`                      | assignment, item states, verdicts, revisions          |
| turn ledger          | `~/.rule-mcp/state/turns/<project>/<session>.json`                | what the hooks saw, per session                       |
| persona records      | `~/.rule-mcp/state/persona/`                                      | which session holds which persona, and the record key |
| pi-intercom registry | `~/.pi/agent/intercom/peers`, `controllers`                       | who was live, and the controller that sent            |
| transcripts          | `~/.pi/agent/sessions`, `~/.claude/projects`, `~/.codex/sessions` | the prompts, the tool calls and their results         |
| the outbox           | `docs/sidecar/outbox.md`                                          | a fallback message, one line each                     |

## Capability matrix

Exercised version: GitHub Codex CLI 0.179.0. The rows below match the capability rows in
`packages/mcp/core/agents/peers/_codex.js`.

| Capability | Executor    | What it does today                                                         |
| ---------- | ----------- | -------------------------------------------------------------------------- |
| discover   | server      | Finds a session by its UUID inside one project. A title is not an address. |
| deliver    | server      | Queues one nudge with `codex queue --thread <uuid> --message <text>`.      |
| pull       | hook        | `UserPromptSubmit` injects owed items; `Stop` may continue a turn once.    |
| observe    | server      | Reads the turn ledger first and the rollout second.                        |
| wake       | unsupported | Codex documents no idle notice.                                            |
| activate   | server      | A separate `codex queue --resume` call, always reported unconfirmed.       |
| interrupt  | unsupported | App-server `turn/interrupt` is documented and not wired here.              |

Unsupported policy behavior:

- Wake has no idle notice. An idle worker stays pending until its next event.
- Interrupt is not wired. Do not promise stopping a running Codex turn.
- Shared-tree perimeter is unavailable until the human-confirmation behavior is
  demonstrated. The blocking encoder is not that behavior, so a `shared` Codex member is
  refused.
- Activation reports `unconfirmed` even on exit zero. The command still succeeds after a
  failed resume, so exit status is not proof of a resumed turn.

Remaining owner acceptance actions:

1. Start two named sessions and run the pair by hand.
2. Trust the hooks once with `/hooks`.
3. Choose the sandbox and approval policy for the worker.

## Known limits

- A Codex title is not an address: discovery refuses it by design.
- The spend of a Codex worker comes from the rollout, so it appears on the team row only where that
  transcript can be read.
- Copilot has no channel between sessions at all; a Copilot member is pull-only, which is file
  [04](04-opencode-and-copilot.md).
