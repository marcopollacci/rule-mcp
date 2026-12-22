# 02 - Team: a Claude lead, two pi workers, one reviewer

Status: `ready to run`. Plan: [`_intercom-team.md`](../plans/_intercom-team.md) WS1-WS8.
Run [01](01-pair-pi-claude.md) first: this file assumes a pair already works in both directions.

> Status 2026-12-09: every step is `ready` **after a clean reinstall** (`setup --uninstall`, then `setup`, then
> `install --agent pi`). The pi guard extension is now written by the installer, its payload reaches the guard as
> pi's own `input`, and the perimeter resolves a relative path against the repository, so a pi worker's write
> outside its prefixes is asked with the file named.

## What this proves

- A roster reserves membership before any process exists, and each worker binds its own session.
- The perimeter guard asks the lead when a member writes outside its prefixes.
- One step, one assignment: a second assignment to the same member is refused.
- A verdict expires when the submitted paths change after it, and a stale one is refused at integration.
- The lead merges one worker branch at a time and ticks the step only after the gates are green.
- Each row carries what the member spent, or the reason its host keeps no readable transcript.

Isolation is **worktree per worker**, so two workers can edit the same area without touching each
other's tree.

## Which harness can take which role

This is the table to read before swapping anything. It is the capability rows of the adapters in
`packages/mcp/core/agents/peers/`, not a preference. `model` means the session's model performs the
step from an instruction; `server` means this server makes the call; `hook` means the host's own
event does it.

| Host                 | discover                                                                   | observe | deliver                | wake        | activate    | pull        | spawn   | inbound policy                    |
| -------------------- | -------------------------------------------------------------------------- | ------- | ---------------------- | ----------- | ----------- | ----------- | ------- | --------------------------------- |
| Claude Code          | server                                                                     | server  | model                  | model       | unsupported | hook        | command | `accept`, `hold`, `refuse`        |
| pi                   | server                                                                     | server  | server (its CLI)       | model       | hook        | hook        | command | none: a message starts a turn     |
| Codex CLI            | server                                                                     | server  | server (`codex queue`) | unsupported | server      | hook        | command | none: read at the next turn       |
| OpenCode             | server                                                                     | server  | server (its API)       | unsupported | server      | unsupported | command | none: `queue` or `steer`, no hold |
| Copilot CLI          | server                                                                     | server  | **unsupported**        | unsupported | unsupported | hook        | command | none: nothing arrives             |
| Devin, Zed, the rest | citation in the channel table only: no adapter, the outbox is the fallback |

Read it as role fit:

- **Lead**: any host that can `deliver`. Claude, pi, Codex, and OpenCode once its adapter is
  registered. Not Copilot: it can receive nothing and send nothing.
- **Worker**: any host with `pull` or with a `deliver` the lead can use. Claude, pi, Codex, and
  Copilot as a pull-only gate; OpenCode reads the item id in the delivered text because it has no pull.
- **Reviewer**: a fresh session on any host above, never the one that held the step.
- **Sidecar** (file 01): a host that can send. Claude and pi today; Codex sends through the queue.
  A Copilot session cannot be a sidecar.
- **Gate** (file 04): Copilot is the strongest here, because it can deny a write and needs no channel.

Two consequences that surprise a run:

- Two members on one host share one usage number: the readers tally a project, and the row says so.
- **Only Claude has an inbound policy.** `accept`, `hold` and `refuse` are Claude's; every other host
  delivers and starts a turn (pi), reads at its next turn (Codex), takes a `queue` or `steer` delivery
  (OpenCode) or receives nothing (Copilot). Parity is an upstream gap in those hosts, not something
  this server can add: the policy belongs to the receiver.
- The outbox is the fallback **only** for a host with no adapter. Every host with one - pi and
  pi-intercom included - uses its own channel, and the run never routes it through the file.
- A host with no adapter is `unsupported` with the outbox named, and the run coordinates through
  `docs/sidecar/outbox.md`, one line per message.

## Prerequisites

| Item                      | What to check                                                              |
| ------------------------- | -------------------------------------------------------------------------- |
| Three harnesses installed | `claude --version`, `pi --version`                                         |
| rule-mcp in each          | `rule-mcp doctor`, then `rule-mcp install --agent claude` and `--agent pi` |
| A repository with a plan  | a real `docs/plans/_*.md` with at least two open steps, one path each      |
| A clean tree              | `git status --short` empty, so a worktree branch is the only change        |

Owner actions:

1. Write `.context/team.json` in the repository (see below). It is a reviewed file: it names who may
   write where, so the lead does not invent a roster at run time.
2. Decide the workers' permission mode. The owner's decision for these runs: a worker runs
   `acceptEdits` and a reviewer runs `plan`, because a reviewer that cannot write is a reviewer that
   cannot fix what it is judging. Claude accepts `--permission-mode` with `acceptEdits`, `auto`,
   `bypassPermissions`, `manual`, `dontAsk` or `plan`; pi documents none of them, so its spawner
   refuses the flag and a pi worker runs on pi's own default; OpenCode is run without `--auto`, ever.

## The team file

```json
{
  "version": 1,
  "roles": {
    "backend": ["src/api/", "test/api/"],
    "docs": ["docs/"],
    "reviewer": ["docs/reviews/"]
  },
  "members": [
    { "name": "api-worker", "role": "backend", "host": "pi", "isolation": "worktree", "permission": "acceptEdits" },
    { "name": "docs-worker", "role": "docs", "host": "pi", "isolation": "worktree", "permission": "acceptEdits" },
    { "name": "reviewer", "role": "reviewer", "host": "claude", "isolation": "shared", "permission": "plan" }
  ]
}
```

`isolation` has no default: an entry without it is refused rather than guessed.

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
# worktrees, one per worker, created by you before the spawn
git worktree add ../wt-api -b feat/api
git worktree add ../wt-docs -b feat/docs
```

```sh
# terminal 1 - the lead
cd ~/Projects/<repo>
claude -n lead --session-id "$(uuidgen)"
```

The two pi workers can be started by hand in their worktrees, or by the spawner:

```sh
rule-mcp team spawn --team <teamId> --dry-run   # prints every argv, starts nothing
```

```sh
# terminal 2 and 3 - if you start them by hand
cd ../wt-api  && pi -n api-worker  --session-id api-worker
cd ../wt-docs && pi -n docs-worker --session-id docs-worker
```

`pi --worktree`, `--permission-mode` and `--agent` are refused by this repository's spawner on
purpose: pi documents none of them.

## The script

| #   | Where    | Type                                                                          | What must happen                                                                          |
| --- | -------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | lead     | `/rule-lead architect`                                                        | the body impersonates, then asks for the team                                             |
| 2   | lead     | `action=create` with the roster                                               | the record is written under `~/.rule-mcp/state/team/`; members are reserved, unbound      |
| 3   | workers  | `action=join` with their own session id                                       | each member moves to `active` with a native key                                           |
| 4   | lead     | `action=assign` one step to `api-worker`                                      | the tool proposes a role from the step's paths; a second assign to that member is refused |
| 5   | worker   | one write inside `src/api/`                                                   | allowed, no question                                                                      |
| 6   | worker   | one write in `docs/`                                                          | the guard **asks**, naming the step and the prefixes                                      |
| 7   | worker   | `action=submit` with the evidence path                                        | the assignment becomes `submitted`; a second submission is refused                        |
| 8   | lead     | hand the submit to `reviewer`                                                 | the reviewer never held the step; a holder is refused                                     |
| 9   | reviewer | run the gate, then `action=verdict` with `outcome`, `gate`, `batchId`, `next` | a `pass` makes the step `ready`; a `fail` returns it with the instruction                 |
| 10  | lead     | merge `feat/api` and run the project gates                                    | then tick with `rule_tool_next` and the evidence path                                     |
| 11  | lead     | `rule_tool_state team=<teamId>`                                               | one row per member with state, step, owed items, usage                                    |

Step 9 is the one that regressed once: a verdict without `next` is now refused, because a verdict
that names no instruction leaves the worker to guess.

## What to look at

```sh
rule-mcp team status --team <teamId>            # the same screen from the CLI
ls ~/.rule-mcp/state/team/*/                    # the record, one file per team
git worktree list                               # two branches, one per worker
```

A stale verdict is the interesting failure: change a submitted file after the verdict and integration
must refuse it, naming the revision it read and the revision the tree has now.

## Pass / fail

Pass when steps 4-11 hold and the merge is one branch at a time with the gates after each. Fail when:

- two members hold one step, or one member holds two;
- a write outside the prefixes is **denied** instead of asked (the policy is ask, not deny);
- a worker stages or commits: only the lead commits, and a member that runs `git commit` must be asked;
- a verdict survives a changed path;
- a generated file (`CHANGELOG.md`, the census) is hand-merged: it is regenerated, and it belongs to
  the lead's integration commit.

## Evidence to keep

Under `docs/intercom-tests/runs/<date>-02/`:

- the team record before and after integration;
- the guard's ask text for step 6;
- the stale-verdict refusal for the changed path;
- the two merge commits and the gate output after each;
- `rule-mcp team status` at the end, with the usage rows.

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

Exercised versions: pi 1.10.0 and @pixu1980/pi-intercom 0.1.0. The rows below match the
capability rows in `packages/mcp/core/agents/peers/_pi.js`.

| Capability | Executor | What it does today                                                         |
| ---------- | -------- | -------------------------------------------------------------------------- |
| discover   | server   | Finds a member by the registry record name or session id in one project.   |
| deliver    | server   | Sends through the pi-intercom command with the item id as the envelope id. |
| pull       | hook     | Only through the extension `input` event; pi has no prompt hook.           |
| observe    | server   | Reads the registry record `busy` flag, then the turn ledger.               |
| wake       | model    | pi has no idle notice. The model polls `intercom_peers` itself.            |
| activate   | hook     | A delivered message starts a turn in an idle `--mode rpc` child.           |

Unsupported behaviors and their consequences:

- pi has no worktree flag. Shared-tree is refused, and isolation uses `git worktree add`
  with the worker started in that process directory.
- Wake has no idle notice. An idle member waits for its next event.
- Pull runs only through the extension `input` event, never a shell hook.
- A registry record that is missing reads `unknown` with no age. A stale record reads
  `unknown` with its age. Neither reads `ended`, because pi publishes no end event; only an
  explicit `session-end` record sets `ended`.
- An ack `ok`, a `queued` hold and a reply at settle are three outcomes, and none is
  completion.

## Known limits

- A shell command can write anywhere it is allowed to: the perimeter reads a path, it does not sandbox
  a process. Worktree isolation is the answer, not the guard.
- In shared-tree mode two workers cannot be fenced apart; that mode is not claimed as safe.
- A member whose record is older than 15 minutes reads `unknown`, never free: reassign once, then ask
  the person.
