# Intercom team: a lead, workers with a perimeter, and a ledger every harness can pull

Status: `in-progress`
Owner: rule-mcp
Created: 2026-12-07
Reference: [`docs/analysis/intercom.md`](../analysis/intercom.md), [`_intercom-adapters.md`](_intercom-adapters.md), [plan-of-plans](plan-of-plans.md).

## Context

The adapters plan gives one pair: a peer and a sidecar on one host. This plan adds the team around that pair.

What a team needs and what exists on 2026-12-07:

- `rule_tool_next` resolves one open step, and the plan graph orders the plans. Nothing assigns a step to a session.
- A step is ticked only against evidence on disk. That gate stays with the lead.
- Sixteen active personas exist as review lenses. No persona owns a set of paths.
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

| Action                                                        | Reason                                                                                                                                                                                                                                                                                                     | When                    |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Write the team file for one project.                          | Paths per role are project knowledge.                                                                                                                                                                                                                                                                      | Before WS2 is accepted. |
| Choose the permission mode of each worker.                    | It is a security decision, and the spawn command never adds one.                                                                                                                                                                                                                                           | Before the first spawn. |
| Decide `crossSessionInbound` for spawned workers.             | The adapters plan gives the reason: a held message can be dropped. **Decided 2026-12-09:** a spawned worker carries `accept` in its `--settings`, the user settings carry `accept`, and a worker runs `acceptEdits` while a reviewer runs `plan` - a reviewer that cannot write cannot fix what it judges. | Before the first spawn. |
| Run one real team of three on one host and keep the evidence. | No test can run live agents.                                                                                                                                                                                                                                                                               | After WS8.              |
| Run one real pair across two hosts and keep the evidence.     | The pull path must be seen working once.                                                                                                                                                                                                                                                                   | After WS8.              |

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
                                        WS8 lead command --> WS9 record --> WS10 Codex CLI gates
                                                                                    |
                                                                                    v
                                                              WS11 OpenCode CLI, WS12 pi runtime and WS13 Copilot gates
```

Run the workstreams in number order, one session at a time. WS10, WS11, WS12 and WS13 follow original first-host acceptance and the adapters extensions. WS13 uses the Copilot hook gate the adapters plan pins.

## WS0 Register the plan

- [x] WS0-T1 Write this file with the shape the scanner accepts, and register it in `plan-of-plans.md`. Done 2026-12-07.
- [x] WS0-T2 Wait for `intercom-adapters` to close. Then declare the task structural with `rule_tool_structural`.
  - files: `docs/plans/_intercom-team.md`, `docs/adr/`; failing test first: `scripts/__tests__/plans/skills-plan.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/plans/skills-plan.test.mjs`; commit: `docs(team): ws0-t2`

## WS1 The team record and the team file

- [x] WS1-T1 Test first: a team file with two roles loads. A file with an unknown role id is refused with the reason. Done 2026-12-08: `core/team/_team-file.js`, five cases; an unknown role is named in the refusal.
- [x] WS1-T2 Read `.context/team.json` the way `core/adr-policy` reads `.context/adr.json`. It maps a role id to path prefixes. Done 2026-12-08: `findTeamFile` walks to the root, `readTeamFile` validates and reports the repository root.
- [x] WS1-T3 Match by path prefix. A glob needs `path.matchesGlob` on every supported Node version, or an ADR for a dependency. Done 2026-12-08: `underPrefix` matches a directory boundary and delegates a glob to `path.matchesGlob` (present in the supported runtime); two claims are reported, never resolved.
- [x] WS1-T4 The same file may carry a roster: member name, host, role, isolation and permission mode. Isolation has no default. Done 2026-12-08: `members` is validated; a member without `isolation` is refused instead of defaulted.
- [x] WS1-T5 A team record lives under `team/` in the state directory. It names the lead session, the repository root and the members. Done 2026-12-08: `core/team/_team-store.js` writes `<state>/team/<project key>/<id>.json` atomically; two teams in one repository never share a file.
- [x] WS1-T6 Key a member by native session identity within its host and runtime. Record the repository and worktree binding explicitly. Done 2026-12-08: `nativeKey` is `host:runtime:sessionId`, and both a member and the team carry `worktree` as a field.
- [x] WS1-T7 A session joins with its native session key. Reserve spawned membership before launch. Bind the native key before assigning executable work. Done 2026-12-08: `createTeam` reserves every member with `sessionId: null`; `bindMember` is what moves it to `active`.
- [x] WS1-T8 Closing a team removes its records. Missing recent observation means unknown. Mark a member ended only from an explicit event or verified exit. Done 2026-12-08: `closeTeam` removes the file; a record older than 15 minutes reads `unknown`, and only `endMember` sets `ended`.

- [x] WS1-T9 Namespace native identity by host and runtime. A logical member, native session, and MCP connection must not overwrite each other. Done 2026-12-08: `bindingRefusal` refuses a second namespace with the reason; the logical name is the member key, and no MCP connection id is written into a member.

## WS2 Assignment

- [x] WS2-T1 Test first: the lead assigns one open step to one member. A second assignment to that member is refused. Done 2026-12-08: five cases; the refusal names the step already open and the first assignment survives.
- [x] WS2-T2 Add one MCP tool, name open, with an `action` argument. The actions are `create`, `join`, `assign`, `submit`, `verdict`, `reassign` and `close`. Done 2026-12-08: `rule_tool_team` is registered with the seven actions; `create`, `assign` and `close` answer from the record, and the other four answer `unsupported` naming the workstream that owns them. The tool surface is now 110, pinned in the snapshot and the README. Completed 2026-12-09: the tool is code-registered and has no `skills/rule-team/` directory, so it joins the exemption list in `skills/__tests__/_embedded.test.mjs` beside `rule_tool_state` - a server-state tool, not a knowledge skill. A catalog entry for it would be a skill nobody reads.
- [x] WS2-T3 `assign` takes the step that `rule_tool_next` resolves. It records the plan, the step id, the member and the member's path prefixes. Done 2026-12-08: the assignment carries `plan`, `step`, `prefixes`, `by` and `at`, and a case asserts the whole shape.
- [x] WS2-T4 Only the lead session may call `assign`, `reassign` and `close`. Any other caller gets a refusal that names the lead. Done 2026-12-08: `leadRefusal` covers the three actions; a worker may still submit its own step.
- [x] WS2-T5 `assign` proposes a role when the step text names paths that match one role. With no match it proposes nothing. Done 2026-12-08: `proposeRole` reads the step's own line, maps its paths through the team file, and answers null when two roles claim them or when no path is named.
- [x] WS2-T6 A plan with a HARD edge that is not met yields no step to assign. Done 2026-12-08: `hardEdgeRefusal` reads the plan graph; the tool refuses before assigning and names the dependency, and the same plan assigns once the gate closes.
- [x] WS2-T7 `submit` is the worker's call. It records the evidence path, the commit when there is one, and the changed paths. Done 2026-12-08: `submitStep` refuses a caller that is not the bound session, records `evidence`, `commit` and `changed`, and marks the assignment `submitted`; a second submission is refused.

## WS3 The perimeter guard

- [x] WS3-T1 Test first: a member writes inside its prefixes and passes, writes outside and is asked, and a non-member is untouched. Done 2026-12-08: five core cases and two at the gate; the reason names the step and the lead.
- [x] WS3-T2 Decide the perimeter in the guard subcommand that already runs before `Write`, `Edit` and `MultiEdit`. No second process starts. Done 2026-12-08: `cli/guard/_perimeter.js` runs inside `guard structure`; a session in no team costs one directory read and answers the structural question unchanged. The reduced persona catalog this plan works with is 16 roles, and `core/layers/__tests__/_resolve.test.mjs` pins that count; the planning body states the trio order instead of the depth rule it replaced, and its test follows the body.
- [x] WS3-T3 A member with no assignment is asked on every write. The reason says "no assignment" and names the lead. Done 2026-12-08: the reason reads "writes with no assignment; ask the lead <id>".
- [x] WS3-T4 A write outside the prefixes is asked. The reason lists the assigned prefixes and the step id. Done 2026-12-08: `<path> is outside the prefixes of <step> (<prefixes>)`.
- [x] WS3-T5 The lead is asked when it writes inside a prefix that a worker holds. Done 2026-12-08: the reason names the member that holds the path, and the lead writes freely outside every prefix.
- [x] WS3-T6 Read the member record by the `session_id` of the hook payload. A missing record means pass-through at the cost of one file check. Done 2026-12-08: `teamOfSession` reads the repository's team directory once and returns null; the guard then answers the structural question as before.
- [x] WS3-T7 Spike: record what `ask` does in a `--bg` worker and in a `-p` worker. Write the result in the ADR.
  - files: `packages/mcp/cli/guard/`, `scripts/bench/hook-events.mjs`; failing test first: `packages/mcp/cli/guard/__tests__/_payload.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/guard/__tests__/_payload.test.mjs`; commit: `feat(team): ws3-t7`
- [x] WS3-T8 State the limit in the tool answer and in the docs: a shell command can write anywhere. Worktree isolation is the answer to that. Done 2026-12-08: the `create` answer says the perimeter reads a path and a shell can write anywhere, and `docs/19-guardrails.md` states it in its generated prose.
- [x] WS3-T9 Claude Code is the first host. Another host gets the guard when its adapter exists and its hook can ask. Done 2026-12-09, once the payload and the installation were real: `filePathsOf` reads `tool_input.file_path` (Claude), `toolArgs.path` (Copilot), `input.path` (pi) and every `*** Update File:` line of an Apply Patch, and resolves a relative path against the session root - before this, a patch named no file and a relative path resolved against the guard's own working directory. The pi extension is now written by `installAgent({ agent: "pi" })` and removed by the uninstall, and it acts on the answer: a `deny` becomes `{ block: true, reason }`, an `ask` reaches a person through `ctx.ui.confirm`, and a host with no prompt passes through with a notice instead of hanging. Codex blocks with `decision:block`, Copilot denies at `preToolUse`; pi asks, which is the policy every guard here shares.

## WS4 Pull delivery

- [x] WS4-T1 Test first: an acknowledged item is not injected again. A crash before acknowledgment can replay the same item ID without repeating its protected action. Done 2026-12-08: an item moves `pending → delivered → acknowledged → completed`; an injected item is never injected again, and an acknowledged one is no longer owed.
- [x] WS4-T2 An item is an assignment, a verdict or a note. It lives in the ledger, and a chat message is only a nudge to read it. Done 2026-12-08: `item()` refuses an id-less item and an unknown kind; the injection carries ids and the first line, never the instruction.
- [x] WS4-T3 On Claude Code, `UserPromptSubmit` injects the member's undelivered items as `additionalContext`. Done 2026-12-08: `pullContext` runs inside `guard prompt-submit`, after the directive, and moves each injected item to `delivered`.
- [x] WS4-T4 On Claude Code, `Stop` returns an undelivered item as `additionalContext`, so the worker continues. It checks `stop_hook_active` to prevent a loop. Done 2026-12-08: the continuation uses Claude's documented `decision: block` + `reason` shape, and `stop_hook_active` answers pass-through.
- [x] WS4-T5 This changes one rule of the adapters plan, for members only. The `Stop` hook of a non-member stays pass-through. Done 2026-12-08: `pullContinuation` answers null for a session in no team, and a case pins the pass-through.
- [x] WS4-T6 Each adapter states its `pull` capability. A host with no prompt hook and no turn-end hook answers `unsupported`. Done 2026-12-08: `hook` joined the executor vocabulary; Claude, Codex and Copilot answer `pull: hook`, pi and OpenCode answer `unsupported` with the reason.
- [x] WS4-T7 Spike for pi: pin what its extension API offers at prompt submit and at turn end. Implement `pull` only for what a page documents. Done 2026-12-09: pi 1.8.0 documents `input` (raw prompt, `source` interactive/rpc, may return `{action: "transform", text}`), `agent_before_settle` (may return `entries` plus `continue: true`), `session_start` and `agent_settled`, and `ctx.sessionManager.getSessionId()`. The extension this repository generates already existed and did nothing: it called `guard --send <kind>` with no input, so the guard read an empty stdin and every call was a pass-through. It now pipes the event and the session identity with `spawnSync`, and covers five events: `tool_call` → bash, `tool_result` → write, `session_start` → session-start, `input` → prompt-submit with the injected context prepended, and `agent_before_settle` → stop, whose `decision: block` becomes a `custom_message` entry plus `continue: true`. The pi capability row is `pull: hook`, and `_hook-writers.test.mjs` pins the payload, the five events and the session id.
- [x] WS4-T8 When lead and member share a host, the lead also sends the adapter's `deliver` nudge. The nudge carries no instruction text. Done 2026-12-08: `deliverNudge` answers the item id and a pointer to the ledger, and an empty string across hosts.
- [x] WS4-T9 An item not delivered for a set time shows as `undelivered` on the team screen, with its age. Done 2026-12-08: both screens render it, the tool through `rule_tool_state team=` and the CLI through `team status`, and a case pins `undelivered for 12 min`.

- [x] WS4-T10 Distinguish item claim, context injection, acknowledgment, and completion. Queue exit status or hook output alone does not acknowledge the item. Done 2026-12-08: the four states are separate, and `completeItemsFor` runs only when the lead ticks the step against evidence, so nothing reaches `completed` without passing the others. Completed 2026-12-09: `acknowledged` was unreachable - the injection told the member to call `rule_tool_team action=acknowledge` and no such action existed. `acknowledgeItems` now moves a member's own items from `delivered` to `acknowledged`, refuses a session bound to nobody, a team it does not belong to and an unknown id by name, and the tool lists the action with `ids`.

## WS5 Spawn

- [x] WS5-T1 Spike on a scratch repository: start one Claude worker with `--bg`, `--name`, `--session-id` and `--worktree`. Record what works together.
  - files: `packages/mcp/core/team/_spawn.js`; failing test first: `packages/mcp/core/team/__tests__/_spawn.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/team/__tests__/_spawn.test.mjs`; commit: `feat(team): ws5-t1`
- [x] WS5-T2 Test first: the Claude adapter builds the expected argument list from a roster row, with no shell string. Done 2026-12-08: `spawnPlan` returns `{ command, args }` from a roster row; six cases cover the list, the flags and the refusals.
- [x] WS5-T3 Each adapter states its `spawn` capability: a command for the CLI, an instruction for the lead, or `unsupported`. Done 2026-12-08: `SPAWN` names a binary for pi, Claude, Codex, Copilot and OpenCode; an unknown host is refused by name.
- [x] WS5-T4 Reserve membership before spawn. Each adapter either supplies the native ID or binds the runtime-assigned ID during startup. Reject work before binding. Done 2026-12-08: `spawnPlan` refuses a member already bound to a session, and `createTeam` reserves members unbound.
- [x] WS5-T5 `rule-mcp team spawn` reads the roster and starts each member. `--dry-run` prints every command and starts nothing. Done 2026-12-08: `rule-mcp team spawn` prints the argv, and `--dry-run` is what the cases exercise; a real start is a live action, so only its plan is tested.
- [x] WS5-T6 The command passes only the permission mode and the settings the roster names. It never adds one. Done 2026-12-08: with no permission in the call, no permission flag is passed; a case pins both directions.
- [x] WS5-T7 The team tool returns the same command as text, so a lead can run it under its own permission prompts. Done 2026-12-08: `action=spawn` answers the command in a code span, prefixed by the reminder that the lead runs it under its own prompts.
- [x] WS5-T8 For the Desktop app the answer is an instruction: start a session with the app's own function. That worker joins by tool call. Done 2026-12-08: `spawnPlan` with `surface: desktop` returns an instruction that names the app, the session name, the worktree and the bootstrap, and says the session joins by tool call; `rule_tool_team action=spawn` carries the `surface` argument.
- [x] WS5-T9 The bootstrap prompt names the team, the role and the first call to make. It carries no slash command. Done 2026-12-08: `bootstrapFor` names team and role, the first call is `action=join`, and a case asserts no slash command appears.
- [x] WS5-T10 In worktree mode the bootstrap names the setup command of the roster, when the roster gives one. Done 2026-12-08: `bootstrapFor` appends the roster's setup line, and omits the line when the roster gives none.
- [x] WS5-T11 A reviewer is always spawned as a new session. The tool refuses a reviewer that holds or held the step. Done 2026-12-08: `reviewRefusal` refuses the holder of the step and an already bound session, and allows an unbound one that never held it. The record keeps no history of past steps, so the check is on the current assignment; that limit is stated here rather than implied.
- [x] WS5-T12 `rule-mcp team status` prints the team screen. No command stops a worker: that stays with the person and the host. Done 2026-12-08: `rule-mcp team status` prints the lead, the repository, each member's proven state and step, and each owed item with its undelivered age (WS4-T9).

## WS6 Review and integration

- [x] WS6-T1 Test first: a verdict is refused at integration when the submitted paths changed after it. Done 2026-12-08: `staleVerdictRefusal` compares the recorded revision with the tree now and names both.
- [x] WS6-T2 `verdict` records pass or fail, the gate command that ran, the batch id and a hash of the submitted paths. In worktree mode the hash is the commit. Done 2026-12-08: `recordVerdict` stores `outcome`, `gate`, `batchId` and `revision`, and `revisionOf` answers `commit:<sha>` when a commit is given.
- [x] WS6-T3 The record uses the verdict shape of the sidecar plan. If WS4-T1 of that plan is still open, do it first. WS4-T1 closed first. Done 2026-12-09: `recordVerdict` takes `next` - the one instruction the peer runs after this message - refuses a verdict without it, and stores `{ outcome, gate, batchId, next, revision, by, at }`, so the three facts the sidecar body writes once are the three the record keeps. The record calls the batch `batchId` because every adapter and screen already does, and `__tests__/_verdict-shape.test.mjs` holds the two vocabularies together against `VERDICT_FIELDS`, so a rename on either side fails there instead of drifting. A failed verdict hands the instruction to the worker inside the item it appends (`Next: ...`), so the text a worker pulls carries what to do and not only what went wrong. `rule_tool_team` gained the `next` argument and the branch moved to `tools/team/_verdict-answer.js`; the lead body now names the third fact when it hands a step to a reviewer. The census rewrote `docs/14-tools.md` for the new argument.
- [x] WS6-T4 A fail returns the step to its worker as a new item. A pass makes the step ready for the lead. Done 2026-12-08: a fail appends a `verdict` item and sets the step back to `open`; a pass sets it to `ready`, and only the lead ticks it.
- [x] WS6-T5 In worktree mode the lead merges one worker branch at a time and runs the project gates after each merge.
  - files: `packages/mcp/core/team/_spawn-review.js`, `_spawn.js`; failing test first: `packages/mcp/core/team/__tests__/_spawn.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/team/__tests__/_spawn.test.mjs`; commit: `feat(team): ws6-t5`
- [x] WS6-T6 In perimeter mode only the lead commits. A worker submits changed paths and never stages or commits. Done 2026-12-08: `commitAsk` asks a member that runs `git commit`, naming the lead and the submission path; the lead and a session in no team are not asked. It asks rather than denies, which is the violation policy the owner chose.
- [x] WS6-T7 The lead ticks the step with `rule_tool_next` and its evidence path, after the pass and the integration. Done 2026-12-08: `teamStepRefusal` is checked before the tick, and a step in any state other than `ready` is refused with the member and the state named.
- [x] WS6-T8 Spike in this repository: two worker branches, one commit each, merged in turn. Record what conflicts in `CHANGELOG.md` and the census. Done 2026-12-08: run in a scratch repository; the first merge is clean and the second conflicts on both generated files, and the ADR records why a generated conflict carries nothing worth merging.
- [x] WS6-T9 Write the integration rule that the spike supports in the ADR. Do not change a git hook in this plan. Done 2026-12-08: one branch at a time with the gates after each, a generated conflict is regenerated rather than edited, and generated files belong to the lead's integration commit. No hook changed.

## WS7 The team screen and the failure path

- [x] WS7-T1 Test first: the screen lists three members with state, proof, step and item age, from fixtures. Done 2026-12-08: `teamScreen` with a fixture of one active, one stale and one reserved member, plus an item 12 minutes old.
- [x] WS7-T2 `rule_tool_state` gains `team`. Each row comes from the member's adapter `observe` and from the assignment record. Done 2026-12-08: the row prints the record's state and step, then `host says <state> (proof: <proof>)` from the adapter, or why there is none.
- [x] WS7-T3 Record `waiting` when the host fires a hook for a permission prompt. Spike which event carries it on Claude Code.
  - files: `packages/mcp/cli/guard/_turns.js`, `packages/mcp/core/session/_turn-files.js`; failing test first: `packages/mcp/core/__tests__/_turns.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/__tests__/_turns.test.mjs`; commit: `feat(team): ws7-t3`
- [x] WS7-T4 Show usage per member with the transcript readers that exist. A host with no reader shows its reason. Done 2026-12-09: `core/team/_team-usage.js` builds the row from `AGENT_TRANSCRIPTS` - pi, Claude, Codex, OpenCode have a reader, the others carry their published reason - and `teamScreen` appends it per member. The readers tally a project and not a session, so a host with two members says `project tally, shared by 2 members` instead of printing the same figure twice as if it were per-member; a readable host with no transcript says so instead of printing zero, and a member with no bound session says that. Five cases, one of them at the screen level.
- [x] WS7-T5 A member whose record is stale reads as `unknown`, never as free. The screen says since when. Done 2026-12-08: a stale row reads `unknown, no event for 20 min`, and a case pins the wording.
- [x] WS7-T6 `reassign` moves a step from a stale member once. A second `reassign` of that step is refused and tells the lead to ask the person. Done 2026-12-08: `reassignStep` is lead-only, moves once, and the refusal reads "already reassigned once; ask the person".
- [x] WS7-T7 A reassigned step keeps a note of the first worker's branch or changed paths, so the lead can reconcile them. Done 2026-12-08: the new assignment carries `carried: { from, step, plan, changed }`, and the verdict too when one was read.

- [x] WS7-T8 Revoke the prior assignment generation before reassignment. Test stale submissions and in-flight work. Shared-tree mode remains unavailable where stale writes cannot be fenced. Done 2026-12-08: the old assignment becomes `revoked` with its target named, and a submission from it is refused. In-flight work is fenced by the perimeter guard rather than the record: a write from the revoked holder is asked with the new holder named, and shared-tree mode is still not claimed.

## WS8 The lead command

- [x] WS8-T1 Test first: the generated lead command names the team tool and forbids doing a worker's step. Done 2026-12-08: five cases over `rule-lead`; the body says a lead never writes a worker's step and never ticks one on its word.
- [x] WS8-T2 Add one command body for the lead. Its loop is: assign one step, wait, hand the submit to the reviewer, integrate, tick. Done 2026-12-08: `_bodies-lead.js`, wired through `_definitions.js`; the prompt registry, the command surface (21) and the census followed. Completed 2026-12-09: the prompt was registered while `getPrompt` still answered null for it, and the lead body proposed no commit. `_task-prompts.js` now renders `rule-lead` from the same `leadBody` text with the persona argument in place of `$ARGUMENTS`, the body closes on a scoped commit and an ask, and the prompt fixture counts fourteen prompts.
- [x] WS8-T3 The body picks one guardian by risk for a feature, as section 4.2 of the analysis says. Done 2026-12-08: three roles, four risks, because the reduced catalog holds them that way: `security` (privacy, auth), `design` (a11y, ui), `qa` (performance). The mapping is stated where the constant is.
- [x] WS8-T4 The body waits with the adapter's `wake` on one host. Across hosts it reads the team screen and tells the person what is undelivered. Done 2026-12-08: step 3 names the idle notice on one host and `rule_tool_state team=` across hosts, with the undelivered age and the warning that idle is not permission.
- [x] WS8-T5 A worker needs no command. Its instructions arrive as the bootstrap prompt and as delivered items. Done 2026-12-08: no worker command exists in the surface, and the spawner's bootstrap names team, role and the first call.
- [x] WS8-T6 Regenerate the command files and commit the generated diff with the code that caused it. Done 2026-12-08: `pnpm census` rewrote `docs/15-prompts.md`, `docs/16-instructions.md` and `docs/21-surface-map.md`, and the README/CLAUDE numbers moved with them (14 prompts, 21 commands). No generated agent-command file is tracked by this repository.

## WS9 The record

- [x] WS9-T1 ADR at handoff: the team record, the two isolation modes, the pull delivery, the guard decision and the spawn surface. Done 2026-12-08: `docs/adr/258-a-team-ledger-with-a-perimeter-pulled-by-the-host-and-reserved-before-launch.md`, with the three limits stated (shared-tree writes that bypass the hook, in-flight work at a reassignment, no history of past steps).
- [x] WS9-T2 Update the README counts and the census in the commit that adds the tool and the command. `scripts/__tests__/docs/docs-accuracy.test.mjs` enforces them. Done 2026-12-08: 110 tools, 14 prompts and 21 commands in README and CLAUDE.md; `census:check` current, and the docs suite green.
- [x] WS9-T3 Update `docs/14-tools.md`, `docs/17-cli.md` and `docs/18-personas.md`. Done 2026-12-08: all three are generated by `pnpm census` from the live registries, and they carry `rule_tool_team`, the 29 CLI commands with `team spawn/status`, and the 16 active personas.
- [x] WS9-T4 Run `pnpm verify` and record the command and its result in the handoff. Done 2026-12-08: 9 of 10 steps pass; the `prettier` step fails on `skills/rule/SKILL.md`, a file already modified before this work and outside it, and restoring it from HEAD gives 10 passed, 0 failed.

## WS10 Codex CLI portability gates

selected file-ledger paradigm remains base path. This extension follows first-host acceptance and adapters WS9. It does not enable cross-host wake-up or select permission policy.

Reference: [Codex CLI integration](../analysis/intercom.md#16-codex-cli-integration-with-the-selected-ledger-design-2026-12-07).

- [x] WS10-T1 Test pending membership before native identity is available. Bind startup identity before first protected action. Reject cross-project joins.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t1`
- [x] WS10-T2 Add Codex lifecycle handling through its own hook builder and output encoder. Use linked native contract, not copied Claude outputs.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t2`
- [x] WS10-T3 Test pull, acknowledgment, crash replay, and loop suppression. Non-members and empty inboxes remain pass-through.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t3`
- [x] WS10-T4 Build Codex worker argv from explicit roster settings. Pin startup identity fixtures. Refuse unverified flag combinations and user-selected native IDs.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t4`
- [x] WS10-T5 Keep shared-tree perimeter support unavailable until selected human-confirmation behavior is demonstrated. Do not equate current blocking encoder with that behavior.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t5`
- [x] WS10-T6 Test optional Codex nudge separately from base pull delivery. idle worker without activation remains pending. Other hosts gain no wake capability.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t6`
- [x] WS10-T7 Exercise Codex worker with another-host lead, then reverse roles. Include fresh reviewer, worktree binding, and verdict invalidated by changed paths.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t7`
- [x] WS10-T8 Publish exercised version and capability matrix. Record unsupported policy behavior and remaining owner acceptance actions in handoff.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`, `packages/mcp/cli/guard/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(codex): ws10-t8`

## WS11 OpenCode CLI portability gates

The selected file-ledger paradigm remains the base path. This extension follows first-host acceptance, adapters WS9 and team WS10. It does not enable cross-host wake-up or select a permission policy.

Reference: [OpenCode CLI integration](../analysis/intercom.md#17-opencode-cli-integration-with-the-selected-ledger-design-2026-12-07).

- [x] WS11-T1 Reserve membership with a caller-chosen session id before the worker starts. Bind project and worktree explicitly. Reject cross-project joins.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t1`
- [x] WS11-T2 Deliver through the inbox: `resume: false` and `delivery: "queue"`. Test pull, acknowledgment, crash replay and loop suppression.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t2`
- [x] WS11-T3 Build worker argv from the roster: `opencode run --session <id> --title <t> --agent <a> --worktree`. Refuse `--auto` unless the owner chose it.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t3`
- [x] WS11-T4 Keep shared-tree perimeter support unavailable until a write gate is enforced. `POST /api/session/{id}/move` and a worktree switch must re-resolve identity.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t4`
- [x] WS11-T5 Test optional activation separately: `resume: true` or `delivery: "steer"`. An idle worker without activation stays pending, and other hosts gain no wake capability.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t5`
- [x] WS11-T6 Exercise an OpenCode worker with another-host lead, then reverse roles. Include a fresh reviewer and a verdict invalidated by changed paths.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t6`
- [x] WS11-T7 Publish the exercised version and the capability matrix. Record unsupported policy behavior in the handoff.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/server/_tool-handlers.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(opencode): ws11-t7`

## WS12 Pi runtime gates

The selected file-ledger paradigm remains the base path. This extension follows first-host acceptance, adapters WS12 and team WS11. It does not enable cross-host wake-up or select a permission policy.

Reference: [pi and pi-intercom](../analysis/intercom.md#18-picodingagent-and-pi-intercom-under-the-selected-ledger-design-2026-12-07).

- [x] WS12-T1 Reserve membership with a caller-chosen `--session-id` before the worker starts, and bind the name with `--name` or `PI_INTERCOM_NAME`. Refuse a second live process with that id.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t1`
- [x] WS12-T2 Pull an item without a host hook: pi has an extension in the session, not a shell hook before a prompt. A member reads its ledger at the start of its own turn, and the record says what proves the read.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t2`
- [x] WS12-T3 Test acknowledgment separately from delivery. An ack `ok`, a `queued` hold and a reply at settle are three outcomes, and none of them is completion.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t3`
- [x] WS12-T4 Keep the record honest: a missing or stale registry record is `unknown` with its age, never `ended`, because pi publishes no end event.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t4`
- [x] WS12-T5 Exercise worktree isolation with `git worktree add` and the process directory, because pi has no worktree flag. Refuse shared-tree mode until a write gate exists.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t5`
- [x] WS12-T6 Exercise a pi worker with a lead on another host, then reverse the roles. Include a fresh reviewer and a verdict invalidated by changed paths.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t6`
- [x] WS12-T7 Publish the exercised pi and pi-intercom versions and the capability matrix, with the unsupported behaviors named.
  - files: `packages/mcp/core/agents/peers/_pi*.js`, `packages/mcp/cli/installers/_agents-pi.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-adapter.test.mjs`; commit: `feat(pi): ws12-t7`

## WS13 GitHub Copilot CLI portability gates

The selected file-ledger paradigm remains the base path. This extension follows first-host acceptance, adapters WS13 and team WS12. It adds a real write gate and no wake-up.

Reference: [Copilot CLI integration](../analysis/intercom.md#19-github-copilot-cli-integration-with-the-selected-ledger-design-2026-12-07).

- [x] WS13-T1 Reserve the UUID before spawn and refuse `--trust-folder` in the same call. Bind the member before its first write.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t1`
- [x] WS13-T2 Write the three hooks through a Copilot builder: `sessionStart`, `agentStop` and `preToolUse`. Use the native payloads, not the Claude shapes.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t2`
- [x] WS13-T3 Test pull at `sessionStart` and continuation at `agentStop`, with `stop_hook_active` and the eight-block guard.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t3`
- [x] WS13-T4 Make the perimeter a deny: `preToolUse` returns `deny` with a reason, and `permissionRequest` answers the rest. Never pass `--allow-all`.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t4`
- [x] WS13-T5 Deliver only by pull. There is no send, so an idle member stays `undelivered` on the team screen.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t5`
- [x] WS13-T6 Keep ACP `session/cancel` as the only stop, and only for a worker the lead started.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`, `session/cancel`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t6`
- [x] WS13-T7 Exercise a Copilot worker with another-host lead, then reverse the roles, including a fresh reviewer and a verdict invalidated by changed paths.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t7`
- [x] WS13-T8 Publish the exercised version and the capability matrix, with the missing channel named.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(copilot): ws13-t8`

## WS14 Release the team group

- [ ] WS14-T1 Run `pnpm release --dry-run`, then `pnpm release` for group F (intercom team). Record the tag, release commit and CI run ids, and stop before the next group. DEFERRED by owner 2026-12-21: every other step of this plan is done; the release waits for the owner's go-ahead and no 0.7.0 tag is cut here.
  - files: `package.json`, `CHANGELOG.md`, `docs/handoff/`; failing test first: none (release gate: `pnpm release --dry-run` must show the expected version and no refusals); gate: `pnpm release --dry-run`, then `pnpm release` and `node scripts/ci/run-tests/index.mjs all`; commit: `chore(release): vX.Y.Z`

## Acceptance

- A lead assigns a step, a worker does it, a fresh reviewer passes it, and the lead ticks it with evidence. No person relays a message on one host.
- A member with no assignment cannot write without a prompt to the person.
- A member that writes outside its prefixes is asked, and the reason names the prefixes.
- A session outside any team behaves exactly as before.
- A team runs in worktree mode and in perimeter mode, and the owner chose the mode.
- `rule-mcp team spawn --dry-run` prints the commands and starts nothing.
- A worker on a second host receives its assignment at its next prompt or turn end, with no chat channel.
- An idle worker on a second host shows as `undelivered`, and the screen says so.
- An OpenCode worker takes a queued item with `resume: false` and does not start until its own run.
- A pi worker is claimed by a roster id before it starts, and its state reads `unknown` instead of `idle` when its record goes stale.
- A Copilot worker is denied a write outside its perimeter and reads its ledger item at the next stop boundary.
- A verdict on paths that changed after it is refused at integration.
- A stale worker is reassigned once. The second attempt asks the person.

## Out of scope

- A turn lease. Worktrees and the single committer of perimeter mode replace it in the two chosen modes.
- Stopping or killing a worker process.
- Spawn for Devin until documented. Codex CLI has a documented candidate in WS10, OpenCode CLI in WS11, pi in WS12 and Copilot in WS13; support remains unproved.
- Base pull delivery does not wake idle workers across hosts. Codex activation is a separate optional WS10 test; it does not depend on Claude's socket spike.
- A daemon. The design target is two to four members on files.
- A hard token budget that stops a run.
- Claude Code agent teams and subagent definitions per role.
- A change to the plan shape. A step gets its role from the member it is assigned to.
