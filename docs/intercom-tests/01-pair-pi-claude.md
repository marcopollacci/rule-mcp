# 01 - Pair: a pi sidecar and a Claude peer

Status: `ready to run`. Plan: [`_intercom-adapters.md`](../plans/_intercom-adapters.md) WS5, WS6, WS12.
This is the smallest real test and every later file assumes it passed.

> Status 2026-12-09: every step is `ready`. The adapter paths this file uses - discovery by name,
> state with a proof, `SendMessage`, `intercom_send`, the refusal while the peer works - are server
> code and do not depend on a host hook payload.

## What this proves

- `rule_tool_state peer=<name> host=claude` finds the Claude session by the name a person gave it.
- The state is `idle` **only** when a `Stop` hook record proves it, and `unknown` otherwise.
- The pi sidecar sends the verdict over its own channel, and the Claude peer answers over its own.
- Two chats never run at the same time: the sidecar refuses to send while the peer is `working`.

It does **not** prove a server-side `deliver` for Claude: that is WS7, still gated off because the
inbox payload is undocumented.

> Role swapping: the capability table in [02](02-team-claude-lead-pi-workers.md#which-harness-can-take-which-role) says which host can be a lead, a worker, a reviewer or a gate. A Copilot session can never be the one that sends.

## Prerequisites

| Item                              | What to check                                                         | Verified on            |
| --------------------------------- | --------------------------------------------------------------------- | ---------------------- |
| rule-mcp in Claude                | `rule-mcp doctor` shows `claude` configured, 7 hook entries           | 2026-12-09             |
| Claude hooks trusted              | the hooks run; `~/.claude/settings.json` carries the rule-mcp entries | 2.1.332                |
| rule-mcp in pi                    | the MCP server is in pi's config, the guard extension is loaded       | pi 1.8.0               |
| pi-intercom on the local checkout | `pi list` names the path install, not the registry's `0.1.0`          | 0.1.0, 8 commits ahead |

Owner actions before the run:

1. Set `crossSessionInbound`, which Claude documents with three values: `accept` delivers, `hold`
   shows a notice and holds the message, `refuse` drops it. The owner's decision for these runs, and the
   installer never writes it:

   | Where                                              | Value    | Why                                                                                          |
   | -------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
   | your user settings, `~/.claude/settings.json`      | `accept` | every session of yours takes a message unattended                                            |
   | the peer's `--settings` when it starts as a worker | `accept` | a `-p` worker has no dialog to approve one                                                   |
   | a 1:1 you want to watch                            | `hold`   | each delivery waits for your approval, and `dialogExpiry` (default five minutes) can drop it |
   | a session that must not be reached                 | `refuse` | the sender reads `Not sent` and the reason                                                   |

   `hold` is opt-in per run, and `refuse` is opt-in per session. The `/config` row **Messages from your
   other sessions** writes the same key, and `dialogExpiry: "never"` keeps a held message until the
   session ends.

2. Name both sessions yourself. A generated name changes mid-session and a name is the address.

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
# terminal 1 - the peer, inside the repository under test
cd ~/Projects/<repo>
claude -n peer-api --session-id "$(uuidgen)"
```

```sh
# terminal 2 - the sidecar, same directory
cd ~/Projects/<repo>
pi -n sidecar
```

If pi still loads the registry build of the extension, `intercom_send` refuses a controller sender
with `unknown sender session`. Check with `pi list` and reinstall from the checkout before the run.

## The script

| #   | Where   | Type                                                  | What must happen                                                                          |
| --- | ------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | sidecar | `/rule-sidecar security`                              | the body impersonates, then asks for a peer name                                          |
| 2   | sidecar | `peer-api`                                            | `rule_tool_state` runs with `host=claude` and finds the session                           |
| 3   | sidecar | -                                                     | the screen prints `state`, `proof`, `batch`, `commit`, and the `deliver:` / `wake:` lines |
| 4   | peer    | ask it to do one small, real task and to end its turn | the `Stop` hook writes `idle` for that session id                                         |
| 5   | sidecar | `/rule-sidecar security` then the same peer name      | state reads `idle` with `proof: hook`, never `unknown`                                    |
| 6   | sidecar | approve the verdict send                              | `SendMessage` reaches the peer; one message per batch                                     |
| 7   | peer    | the verdict arrives as a normal message               | the peer applies the one instruction it names                                             |
| 8   | sidecar | check the state while the peer works                  | `working`, and the sidecar refuses to send a second message                               |
| 9   | peer    | finish                                                | `idle` again, with the batch id of that turn                                              |

## What to look at

```sh
# the peer's state as the server sees it
rule-mcp tools call rule_tool_state --json '{"peer":"peer-api","host":"claude","projectDir":"'$PWD'"}'

# the ledger the hooks wrote for the peer's session
ls ~/.rule-mcp/state/turns/*
```

In the peer's transcript, the delivered message is one user row. In the sidecar's, `rule_tool_state`
must print a `proof`. A screen that says `idle` with `proof: none` is a failure, not a pass.

## Pass / fail

Pass when items 5, 6, 8 and 9 hold, and the number of delivered messages equals the number of
batches. Fail when:

- the peer never reads `idle` after its turn → the `Stop` hook is not installed or not trusted;
- the sidecar sends while the state is `working` → the refusal regressed, stop and report;
- the peer receives the verdict twice → two envelopes for one batch, which the body forbids.

## Evidence to keep

Save, under `docs/intercom-tests/runs/<date>-01/`:

- the two `rule_tool_state` outputs (before the send and after the peer's turn);
- the peer's `Stop` record from `~/.rule-mcp/state/turns/`;
- the first line of every message the peer received;
- the versions: `claude --version`, `pi --version`, `pi list | grep intercom`, `rule-mcp --version`.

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

## Known limits

- Claude's Desktop Code tab shares the transcript root, so it works; the Chat tab has no channel and
  is not a target.
- A message cannot approve a permission prompt: a peer waiting at one stays waiting, and that is a
  finding to record, not a bug to fix.
- `sent` never means `read`. Only the peer's next turn proves it read.
