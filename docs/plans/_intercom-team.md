# Intercom team: a lead, workers with a perimeter, and a ledger every harness can pull

Status: `planned`
Owner: rule-mcp
Created: 2026-12-07
Reference: [`docs/analysis/intercom.md`](../analysis/intercom.md), [`_intercom-adapters.md`](_intercom-adapters.md), [plan-of-plans](plan-of-plans.md).

## Context

The adapters plan gives one pair: a peer and a sidecar on one host. This plan adds the team around that pair.

What a team needs and what exists on 2026-12-07:

- `rule_tool_next` resolves one open step, and the plan graph orders the plans. Nothing assigns a step to a session.
- A step is ticked only against evidence on disk. That gate stays with the lead.
- Nineteen personas exist as review lenses. No persona owns a set of paths.
- The guard hook already runs before every `Write`, `Edit` and `MultiEdit` on Claude Code. It asks about one thing today, a structural change.
- `projectKey` hashes the working directory. A git worktree therefore gets a different key from its repository.
- No glob matcher ships in the repository, as a dependency or as a module.

Claude Code offers the facts below. They were read on 2026-12-07 from `claude --help` and from its documentation.

- The CLI has the flags `--bg`, `--worktree`, `--name`, `--session-id`, `--permission-mode`, `--settings` and `--agent` in version 2.1.332.
- `--worktree` creates `.claude/worktrees/<name>/` on a branch named `worktree-<name>`.
- In a worktree the hook input `cwd` is the worktree root. `CLAUDE_PROJECT_DIR` stays at the project root.
- A `Stop` hook can return `additionalContext`, and the conversation continues. Its input carries `stop_hook_active` and `permission_mode`.
- A `UserPromptSubmit` hook can add context and can set `sessionTitle`.
- The hook reference lists the events `PermissionRequest` and `Notification`. Their payloads were not read for this plan.
- A `claude -p` worker binds an inbox and can receive messages.
- Agent teams are experimental and scoped to one lead session, so this plan does not build on them.

Sources:

- [Worktrees](https://code.claude.com/docs/en/worktrees).
- [Hooks reference](https://code.claude.com/docs/en/hooks).
- [Subagents](https://code.claude.com/docs/en/sub-agents).
- [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging).

## Decisions taken on 2026-12-07

The owner answered eight questions through the question dialog. Each row states the consequence that was accepted.

| Decision      | Choice                                                                                  | Accepted consequence                                                                                    |
| ------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Isolation.    | The owner picks one per team: a worktree per worker, or a shared tree with a perimeter. | Two modes are built and tested. In the shared tree a gate also measures other workers' unfinished work. |
| Spawn.        | Both: an instruction the lead runs, and a CLI command.                                  | rule-mcp starts agent processes, so the command is a security surface.                                  |
| Channel.      | No assignment, no write.                                                                | The rule holds only where a host has a hook before a write. Shell writes escape it.                     |
| Violation.    | The hook asks the person.                                                               | A background worker waits at the prompt until a person answers.                                         |
| Across hosts. | A ledger that the worker's hooks pull from.                                             | A worker that is already idle is not woken across hosts.                                                |
| Unit.         | One step at a time.                                                                     | More round trips happen between the lead and a worker.                                                  |
| Perimeter.    | A data file in the project.                                                             | The file is coarse, and each project maintains its own.                                                 |
| Failure.      | The lead reassigns once, then asks the person.                                          | A worker wrongly judged dead can leave half a step to reconcile.                                        |

Defaults from section 10 of the analysis were not asked again:

- The target is two to four members. The ledger is files, not a daemon.
- The reviewer is always a fresh session that never wrote the code.
- Cost is reviewed afterwards. The team screen shows usage per member with the readers that exist.

## Owner actions

These steps need a person, a live chat or a security decision. An agent must not do them.

| Action                                                        | Reason                                                             | When                    |
| ------------------------------------------------------------- | ------------------------------------------------------------------ | ----------------------- |
| Write the team file for one project.                          | Paths per role are project knowledge.                              | Before WS2 is accepted. |
| Choose the permission mode of each worker.                    | It is a security decision, and the spawn command never adds one.   | Before the first spawn. |
| Decide `crossSessionInbound` for spawned workers.             | The adapters plan gives the reason: a held message can be dropped. | Before the first spawn. |
| Run one real team of three on one host and keep the evidence. | No test can run live agents.                                       | After WS8.              |
| Run one real pair across two hosts and keep the evidence.     | The pull path must be seen working once.                           | After WS8.              |

## Rules for every workstream

- The rules of the adapters plan apply here: failing test first, a fixed test home, no guess for an unknown shape.
- A session that is not a team member sees no change. Each workstream has a test for that.
- One file has one writer. The lead writes assignments, and each session's own hooks write its turn record.
- Only the lead edits `docs/plans/` and ticks a step.
- Run the gates of the adapters plan after each workstream.

## Dependency graph

Depends on: `intercom-adapters` (HARD), `intercom-sidecar` (ORDER). The team uses the adapter contract, the session key and the turn ledger. It reuses the verdict shape that WS4-T1 of the sidecar plan writes.

Feeds: `docs/14-tools.md`, `docs/17-cli.md`, `docs/18-personas.md` and the README counts.

Shared files: the paths below. A path marked new does not exist yet.

- `packages/mcp/core/agents/peers/`: each adapter gains `spawn` and `pull`.
- `packages/mcp/core/agents/_hooks.js`.
- `packages/mcp/cli/guard/_run.js` and `_structure.js`.
- `packages/mcp/tools/state/_state.js` and `_register.js`.
- `packages/mcp/tools/next/`: read only, for the step to assign.
- `packages/mcp/core/team/` (new): the team record, the roster, assignments and the perimeter.
- `packages/mcp/tools/team/` (new): the team tool.
- `packages/mcp/cli/_register-team.js` (new): the `team` command.
- `packages/mcp/core/agents/commands/`: one new body for the lead.

```text
WS0 register
   |
   v
WS1 team record and team file --> WS2 assignment --> WS3 perimeter guard
                                       |
                                       v
                             WS4 pull delivery --> WS5 spawn
                                                      |
                                                      v
               WS6 review and integration --> WS7 team screen and failure path
                                                      |
                                                      v
                                        WS8 lead command --> WS9 record
```

Run the workstreams in number order, one session at a time.

## WS0 Register the plan

- [x] WS0-T1 Write this file with the shape the scanner accepts, and register it in `plan-of-plans.md`. Done 2026-12-07.
- [ ] WS0-T2 Wait for `intercom-adapters` to close. Then declare the task structural with `rule_tool_structural`.

## WS1 The team record and the team file

- [ ] WS1-T1 Test first: a team file with two roles loads. A file with an unknown role id is refused with the reason.
- [ ] WS1-T2 Read `.context/team.json` the way `core/adr-policy` reads `.context/adr.json`. It maps a role id to path prefixes.
- [ ] WS1-T3 Match by path prefix. A glob needs `path.matchesGlob` on every supported Node version, or an ADR for a dependency.
- [ ] WS1-T4 The same file may carry a roster: member name, host, role, isolation and permission mode. Isolation has no default.
- [ ] WS1-T5 A team record lives under `team/` in the state directory. It names the lead session, the repository root and the members.
- [ ] WS1-T6 Key a member by session id alone. A worktree and its repository then resolve to one team without a git call.
- [ ] WS1-T7 A session joins by tool call with the session key from the adapters plan. A spawned session is registered before it starts.
- [ ] WS1-T8 Closing a team removes its records. A record with no live member for a set time reads as closed.

## WS2 Assignment

- [ ] WS2-T1 Test first: the lead assigns one open step to one member. A second assignment to that member is refused.
- [ ] WS2-T2 Add one MCP tool, name open, with an `action` argument. The actions are `create`, `join`, `assign`, `submit`, `verdict`, `reassign` and `close`.
- [ ] WS2-T3 `assign` takes the step that `rule_tool_next` resolves. It records the plan, the step id, the member and the member's path prefixes.
- [ ] WS2-T4 Only the lead session may call `assign`, `reassign` and `close`. Any other caller gets a refusal that names the lead.
- [ ] WS2-T5 `assign` proposes a role when the step text names paths that match one role. With no match it proposes nothing.
- [ ] WS2-T6 A plan with a HARD edge that is not met yields no step to assign.
- [ ] WS2-T7 `submit` is the worker's call. It records the evidence path, the commit when there is one, and the changed paths.

## WS3 The perimeter guard

- [ ] WS3-T1 Test first: a member writes inside its prefixes and passes, writes outside and is asked, and a non-member is untouched.
- [ ] WS3-T2 Decide the perimeter in the guard subcommand that already runs before `Write`, `Edit` and `MultiEdit`. No second process starts.
- [ ] WS3-T3 A member with no assignment is asked on every write. The reason says "no assignment" and names the lead.
- [ ] WS3-T4 A write outside the prefixes is asked. The reason lists the assigned prefixes and the step id.
- [ ] WS3-T5 The lead is asked when it writes inside a prefix that a worker holds.
- [ ] WS3-T6 Read the member record by the `session_id` of the hook payload. A missing record means pass-through at the cost of one file check.
- [ ] WS3-T7 Spike: record what `ask` does in a `--bg` worker and in a `-p` worker. Write the result in the ADR.
- [ ] WS3-T8 State the limit in the tool answer and in the docs: a shell command can write anywhere. Worktree isolation is the answer to that.
- [ ] WS3-T9 Claude Code is the first host. Another host gets the guard when its adapter exists and its hook can ask.

## WS4 Pull delivery

- [ ] WS4-T1 Test first: an undelivered item is injected once, marked delivered, and never injected twice.
- [ ] WS4-T2 An item is an assignment, a verdict or a note. It lives in the ledger, and a chat message is only a nudge to read it.
- [ ] WS4-T3 On Claude Code, `UserPromptSubmit` injects the member's undelivered items as `additionalContext`.
- [ ] WS4-T4 On Claude Code, `Stop` returns an undelivered item as `additionalContext`, so the worker continues. It checks `stop_hook_active` to prevent a loop.
- [ ] WS4-T5 This changes one rule of the adapters plan, for members only. The `Stop` hook of a non-member stays pass-through.
- [ ] WS4-T6 Each adapter states its `pull` capability. A host with no prompt hook and no turn-end hook answers `unsupported`.
- [ ] WS4-T7 Spike for pi: pin what its extension API offers at prompt submit and at turn end. Implement `pull` only for what a page documents.
- [ ] WS4-T8 When lead and member share a host, the lead also sends the adapter's `deliver` nudge. The nudge carries no instruction text.
- [ ] WS4-T9 An item not delivered for a set time shows as `undelivered` on the team screen, with its age.

## WS5 Spawn

- [ ] WS5-T1 Spike on a scratch repository: start one Claude worker with `--bg`, `--name`, `--session-id` and `--worktree`. Record what works together.
- [ ] WS5-T2 Test first: the Claude adapter builds the expected argument list from a roster row, with no shell string.
- [ ] WS5-T3 Each adapter states its `spawn` capability: a command for the CLI, an instruction for the lead, or `unsupported`.
- [ ] WS5-T4 The spawner creates the session id, writes the member record, then starts the process. The worker is a member before its first tool call.
- [ ] WS5-T5 `rule-mcp team spawn` reads the roster and starts each member. `--dry-run` prints every command and starts nothing.
- [ ] WS5-T6 The command passes only the permission mode and the settings the roster names. It never adds one.
- [ ] WS5-T7 The team tool returns the same command as text, so a lead can run it under its own permission prompts.
- [ ] WS5-T8 For the Desktop app the answer is an instruction: start a session with the app's own function. That worker joins by tool call.
- [ ] WS5-T9 The bootstrap prompt names the team, the role and the first call to make. It carries no slash command.
- [ ] WS5-T10 In worktree mode the bootstrap names the setup command of the roster, when the roster gives one.
- [ ] WS5-T11 A reviewer is always spawned as a new session. The tool refuses a reviewer that holds or held the step.
- [ ] WS5-T12 `rule-mcp team status` prints the team screen. No command stops a worker: that stays with the person and the host.

## WS6 Review and integration

- [ ] WS6-T1 Test first: a verdict is refused at integration when the submitted paths changed after it.
- [ ] WS6-T2 `verdict` records pass or fail, the gate command that ran, the batch id and a hash of the submitted paths. In worktree mode the hash is the commit.
- [ ] WS6-T3 The record uses the verdict shape of the sidecar plan. If WS4-T1 of that plan is still open, do it first.
- [ ] WS6-T4 A fail returns the step to its worker as a new item. A pass makes the step ready for the lead.
- [ ] WS6-T5 In worktree mode the lead merges one worker branch at a time and runs the project gates after each merge.
- [ ] WS6-T6 In perimeter mode only the lead commits. A worker submits changed paths and never stages or commits.
- [ ] WS6-T7 The lead ticks the step with `rule_tool_next` and its evidence path, after the pass and the integration.
- [ ] WS6-T8 Spike in this repository: two worker branches, one commit each, merged in turn. Record what conflicts in `CHANGELOG.md` and the census.
- [ ] WS6-T9 Write the integration rule that the spike supports in the ADR. Do not change a git hook in this plan.

## WS7 The team screen and the failure path

- [ ] WS7-T1 Test first: the screen lists three members with state, proof, step and item age, from fixtures.
- [ ] WS7-T2 `rule_tool_state` gains `team`. Each row comes from the member's adapter `observe` and from the assignment record.
- [ ] WS7-T3 Record `waiting` when the host fires a hook for a permission prompt. Spike which event carries it on Claude Code.
- [ ] WS7-T4 Show usage per member with the transcript readers that exist. A host with no reader shows its reason.
- [ ] WS7-T5 A member whose record is stale reads as `unknown`, never as free. The screen says since when.
- [ ] WS7-T6 `reassign` moves a step from a stale member once. A second `reassign` of that step is refused and tells the lead to ask the person.
- [ ] WS7-T7 A reassigned step keeps a note of the first worker's branch or changed paths, so the lead can reconcile them.

## WS8 The lead command

- [ ] WS8-T1 Test first: the generated lead command names the team tool and forbids doing a worker's step.
- [ ] WS8-T2 Add one command body for the lead. Its loop is: assign one step, wait, hand the submit to the reviewer, integrate, tick.
- [ ] WS8-T3 The body picks one guardian by risk for a feature, as section 4.2 of the analysis says.
- [ ] WS8-T4 The body waits with the adapter's `wake` on one host. Across hosts it reads the team screen and tells the person what is undelivered.
- [ ] WS8-T5 A worker needs no command. Its instructions arrive as the bootstrap prompt and as delivered items.
- [ ] WS8-T6 Regenerate the command files and commit the generated diff with the code that caused it.

## WS9 The record

- [ ] WS9-T1 ADR at handoff: the team record, the two isolation modes, the pull delivery, the guard decision and the spawn surface.
- [ ] WS9-T2 Update the README counts and the census in the commit that adds the tool and the command. `scripts/__tests__/docs/docs-accuracy.test.mjs` enforces them.
- [ ] WS9-T3 Update `docs/14-tools.md`, `docs/17-cli.md` and `docs/18-personas.md`.
- [ ] WS9-T4 Run `pnpm verify` and record the command and its result in the handoff.

## Acceptance

- A lead assigns a step, a worker does it, a fresh reviewer passes it, and the lead ticks it with evidence. No person relays a message on one host.
- A member with no assignment cannot write without a prompt to the person.
- A member that writes outside its prefixes is asked, and the reason names the prefixes.
- A session outside any team behaves exactly as before.
- A team runs in worktree mode and in perimeter mode, and the owner chose the mode.
- `rule-mcp team spawn --dry-run` prints the commands and starts nothing.
- A worker on a second host receives its assignment at its next prompt or turn end, with no chat channel.
- An idle worker on a second host shows as `undelivered`, and the screen says so.
- A verdict on paths that changed after it is refused at integration.
- A stale worker is reassigned once. The second attempt asks the person.

## Out of scope

- A turn lease. Worktrees and the single committer of perimeter mode replace it in the two chosen modes.
- Stopping or killing a worker process.
- Spawn for pi, opencode, Codex and Devin until a page documents a start command.
- Waking an idle worker across hosts. The inbox socket spike of the adapters plan is the path to it.
- A daemon. The design target is two to four members on files.
- A hard token budget that stops a run.
- Claude Code agent teams and subagent definitions per role.
- A change to the plan shape. A step gets its role from the member it is assigned to.
