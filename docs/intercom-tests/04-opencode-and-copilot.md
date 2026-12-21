# 04 - OpenCode and Copilot: the host that can act, and the host that can only pull

Status: `partly blocked` - the Copilot half runs today, the OpenCode half needs a decision. Plan: [`_intercom-adapters.md`](../plans/_intercom-adapters.md) WS11, WS13,
[`_intercom-team.md`](../plans/_intercom-team.md) WS11, WS13.
Run [03](03-team-cross-host-codex.md) first: this file covers the two hosts whose limits are fixed.

> Status 2026-12-09: every step is `ready` after a clean reinstall, **when `RULE_MCP_OPENCODE_URL` names the
> OpenCode server**. The adapter joins the default registry only with that variable: the background service picks its
> port at start and no page documents a default, so the URL is a fact the caller supplies. Without it the host reads
> `unsupported` and the outbox is the fallback, which is the truth rather than a guessed port.
>
> `opencode api` is deliberately not the transport: it exits **0** on an HTTP 400 and prints a text line, so an
> adapter over it would read a refusal as success and lose the 409 that proves an id was not reused.

## What this proves

- An OpenCode member is discovered by the claim marker `metadata.intercom.chat` inside its project,
  then by an exact title; two matches are `ambiguous`, a subagent is excluded.
- Delivery goes through the server API with `delivery: "queue"` and `resume: false`; a reused prompt id
  answers 409 and never forks a second session.
- Observation comes from `time.busy` against `time.idle`; a 404 is `unknown` with proof `none`.
- A permission request is **surfaced**, never auto-approved.
- A Copilot member has no channel and is pull-only: the hook gate denies a write, and the ledger item
  is read at the next stop boundary through `agentStop`.

It does not prove an HTTP MCP install for OpenCode: the daemon serves SSE at `/sse` and OpenCode wants
Streamable HTTP at `/mcp`, so the installer leaves that host's remote matrix alone. That is a decision,
not a bug.

> Role swapping: the capability table in [02](02-team-claude-lead-pi-workers.md#which-harness-can-take-which-role) says which host can be a lead, a worker, a reviewer or a gate. A Copilot session can never be the one that sends.

## Prerequisites

| Item                      | What to check                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| OpenCode installed        | `opencode --version`, `opencode api --help`                                                           |
| OpenCode server reachable | the API port the running server prints; `opencode --standalone` for a private one                     |
| Copilot installed         | `copilot --version` (1.0.129 at the time of writing)                                                  |
| Copilot hooks installed   | `rule-mcp install --agent copilot`; `.github/hooks/` or `~/.copilot/hooks/` carries the rule-mcp file |
| Lead already working      | files 02 and 03 passed                                                                                |

Owner actions:

1. `--auto` stays off, always: a request is surfaced and **you** resolve it in the OpenCode TUI. The
   adapter reads the request and posts no approval, which a test pins. The server never approves a
   permission on your behalf, in any host.
2. The Copilot hook stays **user-level**: `~/.copilot/hooks/rule-mcp.json`, where the installer writes
   it. It reaches this machine only, enters no repository, and never surprises a teammate who has no
   rule-mcp. A repository-level `.github/hooks/` stays possible and is not used here.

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
# the OpenCode server this build may call, in the environment the server reads
export RULE_MCP_OPENCODE_URL=http://127.0.0.1:<port>

# terminal 1 - the lead
cd ~/Projects/<repo>
claude -n lead --session-id "$(uuidgen)"

# terminal 2 - the OpenCode member, in its worktree, on a private server
git worktree add ../wt-open -b feat/open
cd ../wt-open && opencode --standalone

# terminal 3 - the Copilot gate worker, in a third worktree
git worktree add ../wt-gate -b feat/gate
cd ../wt-gate && copilot
```

For a quick OpenCode operation without the TUI, the CLI can drive the running server:

```sh
opencode api GET /api/session/active
opencode --session <id> --prompt "read ledger item itm_0001"
```

## The script

| #   | Where    | Talk to  | What must happen                                                                                 |
| --- | -------- | -------- | ------------------------------------------------------------------------------------------------ |
| 1   | lead     | OpenCode | `action=create` with an `opencode` member; the roster carries the claim marker to place          |
| 2   | OpenCode | -        | `action=join` with the claim: `metadata.intercom.chat` is written on the session                 |
| 3   | lead     | OpenCode | `action=assign` a step; the discovery finds the session by the claim, not by the title           |
| 4   | lead     | OpenCode | delivery: `POST /api/session/{id}/prompt` with the item id, `delivery: "queue"`, `resume: false` |
| 5   | lead     | OpenCode | send the same prompt id again                                                                    | 409, and the session count does not move                                        |
| 6   | OpenCode | -        | a permission request appears                                                                     | the lead sees it and it is **not** approved by the server                       |
| 7   | lead     | OpenCode | `rule_tool_state team=<teamId>`                                                                  | the OpenCode row reads `working`/`idle` from `time.busy`, or `unknown` on 404   |
| 8   | Copilot  | -        | `action=join` with the roster UUID                                                               | a member with no claim is `unsupported` with the reason                         |
| 9   | Copilot  | -        | attempt a write outside the prefixes                                                             | `preToolUse` **denies** it; this host can refuse, and it cannot carry a message |
| 10  | Copilot  | -        | reach a stop boundary with an owed item                                                          | `agentStop` hands back the ledger item as the continuation                      |
| 11  | lead     | -        | integrate and tick                                                                               | as in file 02                                                                   |

Step 6 is the one to watch: `surfaced` means the number of POSTs after reading the request is zero.

## What to look at

```sh
opencode api GET /api/session/active            # the row the adapter reads
rule-mcp team status --team <teamId>            # the same screen, both hosts
ls ~/.local/share/opencode/storage/message      # the transcripts the usage reader walks
```

A Copilot row must never claim a delivery. If it does, the capability table regressed: that host has
no inter-session channel and the plan records it as pull-only on purpose.

## Pass / fail

Pass when steps 2-10 hold and no capability is claimed that the run did not exercise. Fail when:

- discovery resolves an OpenCode session by title when two sessions share it;
- a reused prompt id creates a second session;
- a permission request is approved by the server;
- the Copilot row reads `idle` from silence, or reports a delivery;
- an HTTP MCP install is claimed for OpenCode while the daemon still serves SSE.

## Evidence to keep

Under `docs/intercom-tests/runs/<date>-04/`:

- `opencode --version`, and the OpenAPI output the run was pinned against;
- the session row with `metadata.intercom`, `time.busy`, `time.idle`, `outcome`;
- the 409 body for the reused id;
- the permission request, and the zero POSTs after it;
- the Copilot `preToolUse` deny output, and the `agentStop` continuation;
- `copilot --version` and the hook file path used.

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

Both halves are published here. The OpenCode half names exercised version opencode v2.6.5 on
127.0.0.1:49374 and matches the capability rows in
`packages/mcp/core/agents/peers/_opencode.js`.

| Capability | Executor    | What it does today                                                   |
| ---------- | ----------- | -------------------------------------------------------------------- |
| discover   | server      | Finds a session by its claim marker or title inside one project.     |
| deliver    | server      | Posts `msg_<item id>` to the session prompt with `delivery: queue`.  |
| pull       | unsupported | No prompt hook and no turn-end hook are documented.                  |
| observe    | server      | Reads `time.busy` and `time.idle` from the runtime's own timestamps. |
| wake       | unsupported | Nothing watches an OpenCode session for idleness.                    |
| activate   | server      | A separate prompt call with `resume: true` or `delivery: steer`.     |
| interrupt  | server      | `POST /api/session/{id}/interrupt` is its own call.                  |

Unsupported policy behavior:

- Pull is unsupported because OpenCode documents no prompt hook and no turn-end hook. The
  worker reads its ledger by tool call.
- Wake is unsupported because nothing watches for idleness. An idle worker stays pending
  until its next event.
- Shared-tree perimeter is refused because no write gate is enforced for OpenCode. A
  `shared` OpenCode member is refused; use a worktree.
- Activation is reported unconfirmed. Acceptance of the prompt is not proof of a resumed turn.
- The server port comes from the runtime's service state file or `RULE_MCP_OPENCODE_URL`, and no
  default exists.

### Copilot half

Exercised version: GitHub Copilot CLI 1.0.129, session
`05ab5175-535d-45cf-b284-a5e0f63f8f27`. The rows below match the capability rows in
`packages/mcp/core/agents/peers/_copilot.js`.

| Capability | Executor    | What it does today                                                    |
| ---------- | ----------- | --------------------------------------------------------------------- |
| discover   | none        | No live registry: a roster claim on the session UUID is required.     |
| deliver    | unsupported | Pull-only. Copilot documents no messaging between sessions.           |
| pull       | hook        | `sessionStart` injects context and `agentStop` may continue the turn. |
| observe    | server      | Reads the turn ledger the installed hooks write.                      |
| wake       | unsupported | No idle notice exists.                                                |
| activate   | hook        | The `agentStop` continuation, capped at eight blocks.                 |
| interrupt  | acp         | `session/cancel` over ACP, only for a worker the lead started.        |

Missing channel, named: Copilot documents no messaging between sessions. Delivery is pull-only,
and an idle member stays undelivered on the team screen with its age until its next event.

Unsupported policy behavior:

- Wake is unsupported. Nothing watches a Copilot session for idleness.
- Delivery has no send. An idle member stays pending or undelivered.
- `preToolUse` answers a deny with a reason, and the trust flags `--trust-folder`, `--allow-all`
  and `--yolo` are refused in the spawn argv.
- Interrupt is ACP `session/cancel` only, for a worker the lead reserved and bound, and never
  another session.

## Known limits

- OpenCode needs Streamable HTTP for an MCP install; the daemon does not serve it, so the channel is
  the API, not MCP.
- Copilot cannot receive a message in any direction: a Copilot member is pull-only, and its value is
  the gate that can deny a write.
- ACP is available in both (`opencode acp`, `copilot --acp`), and it is **not** exercised here. It is
  the last optional workstream and it waits for your decision.
