# Intercom adapters: one contract per host, Claude first, pi moved onto it

Status: `planned`
Owner: rule-mcp
Created: 2026-12-07
Reference: [`docs/analysis/intercom.md`](../analysis/intercom.md), [`_intercom-sidecar.md`](_intercom-sidecar.md), [plan-of-plans](plan-of-plans.md).

## Context

`/rule-sidecar` works on pi only. On Claude Code it stops at step 2, before the send.

What the code and the documentation say on 2026-12-07:

- `findPeer` reads one root, `~/.pi/agent/sessions`. A Claude session name can never match.
- The body orders the session to stop when no name matches.
- A probe on this branch confirmed it. `peerScreen` answered "no session carries that name" for a session that `ListAgents` listed as busy.
- Claude Code documents the whole channel. `ListAgents` discovers a session and reports its state. `SendMessage` delivers.
- `SendMessage` with `notify_when_idle` returns one notice when the peer next goes idle.
- Claude Code documents the hook events `Stop` and `SessionEnd`. Each hook receives `session_id`, `prompt_id`, `transcript_path` and `cwd`.
- `Stop` also carries `last_assistant_message`. The same page says the transcript is written asynchronously and can lag.
- rule-mcp installs four hook events for Claude: `PreToolUse`, `PostToolUse`, `SessionStart`, `UserPromptSubmit`. No event marks the end of a turn.
- The persona record is keyed by project. Two Claude windows in one folder overwrite each other's role.
- The Desktop app Code tab runs the same engine as the CLI, and its sessions write to the same transcript root. One adapter covers both.
- The Desktop app Chat tab has no cross-session channel and is not an install target.

Sources, read on 2026-12-07:

- [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging).
- [Hooks reference](https://code.claude.com/docs/en/hooks).
- [Agent teams](https://code.claude.com/docs/en/agent-teams).

Two facts were observed on one machine and are not on the pages above. Treat both as unverified until a task pins them.

- Claude transcripts carry `agent-name` and `custom-title` rows. The last row holds the current session name.
- Claude Code keeps a live registry in `~/.claude/sessions/`. No product code in this plan reads it.

## Decisions taken on 2026-12-07

The owner chose these four through the question dialog. Each row states the consequence that was accepted.

| Decision              | Choice                                                                               | Accepted consequence                                                         |
| --------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Scope.                | One contract, pi moved onto it, Claude added.                                        | The plan is larger and touches the pi path that works today.                 |
| Peer state on Claude. | A ledger that hooks write.                                                           | Two more hook events run, and only sessions with rule-mcp hooks are visible. |
| Send.                 | The model sends with `SendMessage`. A socket spike is the last, optional workstream. | The server cannot prove delivery until that spike closes.                    |
| Session identity.     | Persona and claim are keyed by session, in this plan.                                | The change reaches the directive, the guard and the impersonation tool.      |

Three defaults were not asked. Each can change before WS4 starts.

- The ledger is a set of files in the state directory, not a daemon service. This is the default of question 2 in section 10 of the analysis.
- Daemon and HTTP install for Claude stay out of this plan.
- No new MCP tool is added. `rule_tool_state` gains arguments, so the tool count and the census do not move.

## Owner actions

These steps need a person, a live chat or a security decision. An agent must not do them.

| Action                                                            | Reason                                                                                                                                       | When                 |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Install rule-mcp into Claude Code with hooks and commands.        | On 2026-12-07 this machine had no rule-mcp server in `~/.claude.json` and no `rule-sidecar` command.                                         | Before the pair run. |
| Name each session with `/rename` or `--name`.                     | A generated name changes during a session, and a name is the address.                                                                        | Before the pair run. |
| Decide the `crossSessionInbound` value for orchestrated sessions. | Sessions in different permission classes hold messages. The Desktop app cannot show the approval dialog and drops them after `dialogExpiry`. | Before the pair run. |
| Run one real pair in one folder and keep the evidence.            | No test can open two live chats.                                                                                                             | After WS6.           |
| Decide whether WS7 continues.                                     | The inbox socket payload may be undocumented.                                                                                                | After WS7-T1.        |

## Rules for every workstream

- Write the failing test first. Run it, see it fail, then change the code.
- A test that writes or deletes sets `RULE_MCP_HOME`, `HOME` and `USERPROFILE` at the top of the file. It sets them before the dynamic import.
- Never call `withHome` with an async callback. It restores the real home at the first `await`.
- An adapter reads only what a page documents or a fixture pins. An unknown shape is `unknown`, never a guess.
- No hook added here can block a turn. Each one exits 0 and answers with pass-through JSON.
- Run the gates after each workstream. They are the touched test files, `pnpm test`, `pnpm run census:check`, `pnpm run format` and `rule_tool_check`.

## Dependency graph

Depends on: `intercom-sidecar` (CONFLICT). Both plans edit the sidecar body and the channel table, so their workstreams never run in two sessions at once.

Feeds: `_intercom-sidecar.md` WS4-T1 with the batch id a verdict names, and WS5 with the cross-host case the outbox serves. It also feeds `docs/14-tools.md`, `docs/16-instructions.md` and `docs/18-personas.md`.

Shared files: the paths below. A path marked new does not exist yet.

- `packages/mcp/core/agents/_peer.js` and its three `_peer-*.js` siblings.
- `packages/mcp/core/agents/_intercom-hosts.js`.
- `packages/mcp/core/agents/commands/_bodies-sidecar.js`.
- `packages/mcp/core/agents/commands/_definitions-personas.js`.
- `packages/mcp/core/agents/_hooks.js`.
- `packages/mcp/cli/guard/_run.js` and `_inject.js`.
- `packages/mcp/core/directive/_session-persona.js` and `_directive.js`.
- `packages/mcp/tools/actions/_impersonation.js`.
- `packages/mcp/tools/state/_state.js` and `_register.js`.
- `packages/mcp/core/agents/peers/` (new): the contract, the registry and one module per host.
- `packages/mcp/core/session/_turns.js` (new): the turn ledger.

```text
WS0 register
   |
   v
WS1 contract --> WS2 pi on the contract
   |
   v
WS3 session identity --> WS4 turn ledger --> WS5 Claude adapter
                                                   |
                                                   v
                              WS6 body and state screen --> WS8 record
                                                   |
                                                   v
                                     WS7 socket spike (optional)
```

Run the workstreams in number order, one session at a time. WS7 waits for the owner.

## WS0 Register the plan

- [x] WS0-T1 Write this file with the shape the scanner accepts, and register it in `plan-of-plans.md`. Done 2026-12-07.
- [ ] WS0-T2 Declare the task structural once with `rule_tool_structural` before WS1 changes a boundary.

## WS1 The adapter contract

One module per host answers four questions. Each capability is reported on its own, so a host can have two of the four.

- [ ] WS1-T1 Test first: a fake adapter in the test file passes a conformance suite. Every real adapter must pass the same suite.
- [ ] WS1-T2 `discover({ name, projectDir })` returns `found`, `none` or `ambiguous`. It searches one project. It never picks the newest match in another project.
- [ ] WS1-T3 `observe(session)` returns `working`, `idle` or `unknown`, with a `proof` of `hook`, `transcript` or `none`. It also returns the batch id and the last turn.
- [ ] WS1-T4 `deliver` and `wake` each state who executes them: `model`, with the exact instruction text, or `server`, with a function.
- [ ] WS1-T5 A registry maps a host id to its adapter. A host with no adapter gets an explicit `unsupported` answer that names the outbox.
- [ ] WS1-T6 A pair on two different hosts gets `observe` from the peer's adapter. Its `deliver` is `unsupported` until a server-side send exists for that peer.
- [ ] WS1-T7 The suite carries three probes from the third pass of the analysis, each as a named test. They are two pending calls, one name in two projects, and a new prompt after an old answer.

## WS2 pi on the contract

- [ ] WS2-T1 Test first: the current pi tests pass unchanged against the pi adapter.
- [ ] WS2-T2 Move `findPeer`, `readSession` and `peerState` behind the pi adapter. Keep the old exports until WS6 removes their last caller.
- [ ] WS2-T3 Scope the name lookup to the requested project. Two sessions with one name in that project return `ambiguous`.
- [ ] WS2-T4 Read a real pi session file and pin the tool call id fields in a fixture. Then correlate each call with its result by id.
- [ ] WS2-T5 Pair the last prompt with the answer that follows it. An answer older than the last prompt is not the last turn.
- [ ] WS2-T6 `deliver` and `wake` for pi are `model` instructions that name `intercom_send` and `intercom_peers`.

## WS3 Session identity

The hook process receives `session_id`. The server process that runs a tool does not. This workstream gives both one key.

- [ ] WS3-T1 Spike, no product code: find a key both processes can compute. Test whether the MCP server process inherits `CLAUDE_CODE_MESSAGING_SOCKET`.
- [ ] WS3-T2 Do not walk the process tree: a hook can run under a shell, and the walk differs per platform.
- [ ] WS3-T3 Record the result. If the server cannot compute the key, the directive carries a short session id and the tools accept it as an argument.
- [ ] WS3-T4 Test first: two sessions in one project set two personas, and each directive carries its own.
- [ ] WS3-T5 Key the persona record by session when the key is known. Fall back to the project key, and say in the tool answer which key was written.
- [ ] WS3-T6 Pass `session_id` and `cwd` from the hook payload into the directive. A host whose payload has no session id keeps the project key.

## WS4 The turn ledger

A small JSON file per session records what the hooks saw. The session's own hooks are its only writer.

- [ ] WS4-T1 Spike with a live session: record which hook events fire when a cross-session message or an idle notice starts a turn.
- [ ] WS4-T2 Test first: a sequence of hook payloads produces the expected record, in a temporary home.
- [ ] WS4-T3 Write the record at `turns/<project key>/<session id>.json` under the state directory. Write a temporary file, then rename it.
- [ ] WS4-T4 `UserPromptSubmit` sets `working` and stores `prompt_id`. `Stop` sets `idle` and stores the end time and the first line of `last_assistant_message`.
- [ ] WS4-T5 `Stop` also stores the commit the tree is on. The git call is bounded the way `cli/guard/_staged.js` bounds its own.
- [ ] WS4-T6 `SessionStart` creates the record with `started`. `SessionEnd` sets `ended` and removes that session's persona record.
- [ ] WS4-T7 Add `Stop` and `SessionEnd` to the Claude hook entries only, with guard subcommands `stop` and `session-end`. Other hosts keep their own builders.
- [ ] WS4-T8 Test that an install written before this plan gains the two events once, and that uninstall removes them.
- [ ] WS4-T9 A `working` record with no event for a set time reads as `unknown` with the stale time. It never reads as `idle`.
- [ ] WS4-T10 If WS4-T1 shows a turn that starts with no hook event, define when a `Stop` record stops proving `idle`. Write that rule in the ADR.
- [ ] WS4-T11 Measure the `Stop` hook with `scripts/bench/hook-lifecycle.mjs` and state the cost in the ADR.

## WS5 The Claude adapter

- [ ] WS5-T1 Pin the session name rows in a fixture cut from a real Claude transcript, with every message body removed. Record the Claude Code versions it came from.
- [ ] WS5-T2 Test first: the conformance suite from WS1 runs against the Claude adapter with a temporary home.
- [ ] WS5-T3 `discover` lists the project's sessions with `listSessions`, then reads the last `agent-name` row, or the last `custom-title` row. A session with neither row has no name.
- [ ] WS5-T4 `observe` reads the ledger record. A session with no record returns `unknown` with proof `none`.
- [ ] WS5-T5 When the record is missing, `observe` may read the transcript for one fact only. A `tool_use` with no `tool_result` for the same id means `working`.
- [ ] WS5-T6 `deliver` is a `model` instruction: one `SendMessage` to the session name, with the short ref only when a listing shows one.
- [ ] WS5-T7 `wake` is a `model` instruction: `SendMessage` with `notify_when_idle` and no message. It states the documented limits: same machine, main conversation, twelve hours.
- [ ] WS5-T8 State two versions in the Claude row of `CHANNELS`. Messaging needs Claude Code 2.1.224. The idle notice needs 2.1.236 in both sessions.

## WS6 The sidecar body and the state screen

- [ ] WS6-T1 Test first: the generated command for a Claude target names `SendMessage`. It never tells the session to stop for a missing pi file.
- [ ] WS6-T2 `rule_tool_state` gains `host`, the harness the peer runs in. The default is the caller's harness, read from the MCP client name.
- [ ] WS6-T3 The peer screen prints the state, its proof, the batch id and the commit. It then prints the `wake` and `deliver` instructions of that host.
- [ ] WS6-T4 Step 2 of the body calls the tool and follows what it prints. The per-host channel list leaves the body.
- [ ] WS6-T5 A host with a citation row and no adapter gets that row on the screen, marked as not exercised.
- [ ] WS6-T6 The body says three Claude facts. A slash command in a message arrives as text. A message cannot approve a permission. A sent message is not a read message.
- [ ] WS6-T7 The body forbids asking the peer for an action this session was denied.
- [ ] WS6-T8 Pass the host catalog to `sidecarBody`, so the fallback line names the hosts with no channel.
- [ ] WS6-T9 Regenerate the command files with `rule-mcp agent-commands`. Commit the generated diff with the code that caused it.

## WS7 The inbox socket spike (optional)

This workstream starts only after the owner says so. Its value is the cross-host case: a pi session could reach a Claude peer through the server.

- [ ] WS7-T1 Read the section "The session's inbox socket" in full. Record whether the page documents the payload line a client posts.
- [ ] WS7-T2 If the payload is not documented, stop here and record that in the ADR. Do not derive the format from a live socket.
- [ ] WS7-T3 If it is documented, add a `server` `deliver` for Claude behind the contract. Test it against a fake Unix socket.
- [ ] WS7-T4 State in the answer that the post passes the receiver's inbound controls, so `sent` still does not mean `read`.

## WS8 The record

- [ ] WS8-T1 ADR at handoff: the adapter contract, the four capabilities, the hook ledger and the session key. Include the rule from WS4-T10.
- [ ] WS8-T2 Update `docs/14-tools.md` for the new `rule_tool_state` arguments and `docs/16-instructions.md` for the two hook events.
- [ ] WS8-T3 Update `docs/18-personas.md`: a persona belongs to a session where the host gives a session id.
- [ ] WS8-T4 Run `pnpm verify` and record the command and its result in the handoff.

## Acceptance

- Two Claude sessions in one folder hold two personas at the same time.
- The state screen says `idle` for a Claude peer only when a `Stop` record proves it.
- A session without hooks, a stale record and a missing record all read as `unknown`.
- One name in two projects returns the session in the requested project, or `ambiguous`. It never returns the newest one elsewhere.
- Two pending tool calls with one result read as `working` on pi and on Claude.
- The pi answers do not change for the cases its tests cover today.
- On Claude, the sidecar command reaches the send step in the owner's pair run. Today it stops at step 2.
- A pair on two different hosts gets an explicit `unsupported` and the outbox.
- The MCP tool count does not change, and `census:check` passes.

## Out of scope

- The turn lease, the assigner, the team screen and the write perimeter. They are increments 1 to 4 in section 9 of the analysis.
- Adapters for opencode, Codex and Devin. The contract is ready for them and no code is written.
- The structural task record in `cli/guard/_task.js`. It has the same project key defect and needs its own decision.
- Agent teams. They are experimental in Claude Code and scoped to one lead session.
- Daemon and HTTP install for Claude, and the SSE session lifetime defect the analysis records for the daemon.
- Writing `crossSessionInbound` from the installer. It is a security setting and stays an owner action.
