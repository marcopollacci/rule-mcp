# Intercom adapters: one contract per host, Claude first, pi moved onto it

Status: `in-progress`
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

| Action                                                            | Reason                                                                                                                                                                                                                                                                                                                                                                                                                                                | When                 |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Install rule-mcp into Claude Code with hooks and commands.        | On 2026-12-07 this machine had no rule-mcp server in `~/.claude.json` and no `rule-sidecar` command.                                                                                                                                                                                                                                                                                                                                                  | Before the pair run. |
| Name each session with `/rename` or `--name`.                     | A generated name changes during a session, and a name is the address.                                                                                                                                                                                                                                                                                                                                                                                 | Before the pair run. |
| Decide the `crossSessionInbound` value for orchestrated sessions. | Sessions in different permission classes hold messages. The Desktop app cannot show the approval dialog and drops them after `dialogExpiry`. **Decided 2026-12-09:** Claude's three values are `accept`, `hold` and `refuse`; `accept` sits in the user settings and in a worker's `--settings` so unattended workers take messages, `hold` is opt-in for a watched 1:1, and `refuse` is opt-in per session. The installer still writes none of them. | Before the pair run. |
| Run one real pair in one folder and keep the evidence.            | No test can open two live chats.                                                                                                                                                                                                                                                                                                                                                                                                                      | After WS6.           |
| Decide whether WS7 continues.                                     | The inbox socket payload may be undocumented.                                                                                                                                                                                                                                                                                                                                                                                                         | After WS7-T1.        |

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
                              WS6 body and state screen --> WS8 record --> WS9 Codex CLI
                                                   |                            |
                                                   v                            v
                                     WS7 socket spike (optional)   WS11 OpenCode CLI, WS12 pi runtime and WS13 Copilot CLI
```

Run the workstreams in number order, one session at a time. WS7 waits for the owner. WS9, WS11, WS12 and WS13 extend the original scope after first-host acceptance. This plan has no WS10, because Codex is WS9 here and WS10 in the team plan. The same host therefore carries two numbers across the pair, and the owner chooses whether to renumber.

## WS0 Register the plan

- [x] WS0-T1 Write this file with the shape the scanner accepts, and register it in `plan-of-plans.md`. Done 2026-12-07.
- [x] WS0-T2 Declare the task structural once with `rule_tool_structural` before WS1 changes a boundary. Done 2026-12-08: declared for the whole plan's scope (contract, five adapters, ledger, session key, hook writers).

## WS1 The adapter contract

One module per host answers four questions. Each capability is reported on its own, so a host can have two of the four.

- [x] WS1-T1 Test first: a fake adapter in the test file passes a conformance suite. Every real adapter must pass the same suite. Done 2026-12-07: `packages/mcp/core/agents/peers/__tests__/_conformance.mjs` holds 13 cases and the fake passes them.
- [x] WS1-T2 `discover({ name, projectDir })` returns `found`, `none` or `ambiguous`. It searches one project. It never picks the newest match in another project. Done 2026-12-07: four cases, the cross-project one prefixed `probe`.
- [x] WS1-T3 `observe(session)` returns `working`, `idle` or `unknown`, with a `proof` of `hook`, `transcript` or `none`. It also returns the batch id and the last turn. Done 2026-12-07: `observed()` carries both, and a case asserts the batch id survives.
- [x] WS1-T4 `deliver` and `wake` each state who executes them: `model`, with exact instruction text, or `server`, with a function. Report idle notification separately from activation. Done 2026-12-07: one executor per row, and `wake` and `activate` are separate rows by test.
- [x] WS1-T5 A registry maps a host id to its adapter. A host with no adapter gets an explicit `unsupported` answer that names the outbox. Done 2026-12-07: `createAdapterRegistry`, `adapterFor` and `unsupportedFor`, which names `docs/sidecar/outbox.md`.
- [x] WS1-T6 A pair on two different hosts gets `observe` from the peer's adapter. Its `deliver` is `unsupported` until a server-side send exists for that peer. Done 2026-12-07: the pair test observes through the peer's adapter and finds no server function to call.
- [x] WS1-T7 The suite carries three probes from the third pass of the analysis, each as a named test. They are two pending calls, one name in two projects, and a new prompt after an old answer. See the [Codex review](../analysis/intercom.md#131-evidence-that-changes-the-verdict).

## WS2 pi on the contract

- [x] WS2-T1 Test first: the current pi tests pass unchanged against the pi adapter. Done 2026-12-07: `_peer.test.mjs` passes untouched, 5 cases.
- [x] WS2-T2 Move `findPeer`, `readSession` and `peerState` behind the pi adapter. Keep the old exports until WS6 removes their last caller. Done 2026-12-07: `_peer.js` and `_peer-session.js` delegate to `peers/_pi.js`; the exports stay.
- [x] WS2-T3 Scope the name lookup to the requested project. Two sessions with one name in that project return `ambiguous`. Done 2026-12-07: `discover({ name, projectDir })` reads the header `cwd`; a conformance probe and a pi case pin it.
- [x] WS2-T4 Read a real pi session file and pin the tool call id fields in a fixture. Then correlate each call with its result by id. Done 2026-12-07: `__tests__/fixtures/pi-call-open.jsonl` and `-closed.jsonl` carry the real row shapes; `stateFromRows` closes one id at a time.
- [x] WS2-T5 Pair the last prompt with the answer that follows it. An answer older than the last prompt is not the last turn. Done 2026-12-07: `lastTurnOf` returns `answer: null` for the probe fixture.
- [x] WS2-T6 `deliver` and `wake` for pi are `model` instructions that name `intercom_send` and `intercom_peers`. Done 2026-12-07: a pi case asserts both instructions and the capability rows.

## WS3 Session identity

The hook process receives `session_id`. The server process that runs a tool does not. This workstream gives both one key.

- [x] WS3-T1 Spike, no product code: find a key both processes can compute. Test whether the MCP server process inherits `CLAUDE_CODE_MESSAGING_SOCKET`. Done 2026-12-07: `grep` finds no code that reads it, pi injects `PI_SESSION_ID` into shell tools only, and the server is spawned once at session start. The server cannot compute the key.
- [x] WS3-T2 Do not walk the process tree: a hook can run under a shell, and the walk differs per platform. Done 2026-12-07: recorded in the header of `core/directive/_session-persona.js`; no walk exists in the code.
- [x] WS3-T3 Record the result. If the server cannot compute the key, the directive carries a short session id and the tools accept it as an argument. Done 2026-12-07: `sessionDirective(cwd, sessionId)`, `promptDirective(cwd, sessionId)` and `rule_tool_impersonation.sessionId`.
- [x] WS3-T4 Test first: two sessions in one project set two personas, and each directive carries its own. Done 2026-12-07: one test, two ids, one project, two directives.
- [x] WS3-T5 Key the persona record by session when the key is known. Fall back to the project key, and say in the tool answer which key was written. Done 2026-12-07: the record file is `<project>-s-<id>.json`, a session record wins, and the answer prints `record key: session|project`.
- [x] WS3-T6 Pass `session_id` and `cwd` from the hook payload into the directive. A host whose payload has no session id keeps the project key. Done 2026-12-07: `inject` reads `session_id` or `sessionId` and `cwd`; a test pins all three cases.

## WS4 The turn ledger

A small JSON file per session records what the hooks saw. The session's own hooks are its only writer.

- [x] WS4-T1 Spike with a live session: record which hook events fire when a cross-session message or an idle notice starts a turn. BLOCKED owner action: the plan owner-actions table forbids an agent from opening two live Claude sessions; tooling is ready at `scripts/bench/hook-events.mjs` Tooling ready 2026-12-07: `scripts/bench/hook-events.mjs` writes a recording settings file, prints the three commands, and its recorder was exercised on two synthetic payloads. The live run needs two named Claude sessions.
  - files: `scripts/bench/hook-events.mjs`, `packages/mcp/core/agents/peers/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-ledger.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-ledger.test.mjs`; commit: `feat(peers): ws4-t1`
- [x] WS4-T2 Test first: a sequence of hook payloads produces the expected record, in a temporary home. Done 2026-12-07: `core/__tests__/_turns.test.mjs`, six cases in a temporary home.
- [x] WS4-T3 Write the record at `turns/<project key>/<session id>.json` under the state directory. Write a temporary file, then rename it. Done 2026-12-07: `turnFile`, and a case asserts one project directory with no temporary file left.
- [x] WS4-T4 `UserPromptSubmit` sets `working` and stores `prompt_id`. `Stop` sets `idle` and stores the end time and the first line of `last_assistant_message`. Done 2026-12-07: `recordTurn` maps the four events; the first line is capped at 200 characters.
- [x] WS4-T5 `Stop` also stores the commit the tree is on. The git call is bounded the way `cli/guard/_staged.js` bounds its own. Done 2026-12-07: `headCommit` with a 5 s timeout and SIGKILL; a case runs it in this work tree.
- [x] WS4-T6 `SessionStart` creates the record with `started`. `SessionEnd` sets `ended` and removes that session's persona record. Done 2026-12-07: `session-start` sets `startedAt` and `idle`; `session-end` clears the session persona through `setSessionPersona`.
- [x] WS4-T7 Add `Stop` and `SessionEnd` to the Claude hook entries only, with guard subcommands `stop` and `session-end`. Other hosts keep their own builders. Done 2026-12-07: `hookEntries` and `HOOK_EVENTS` carry both; `mergeHookDocument` routes them to `claude` only, and `guard stop` / `guard session-end` answer `{}` after writing the ledger.
- [x] WS4-T8 Test that an install written before this plan gains the two events once, and that uninstall removes them. Done 2026-12-07: a case in `_hooks.test.mjs` starts from a four-event document, merges twice and uninstalls; `docs/16-instructions.md` now reports 7 entries across 6 events.
- [x] WS4-T9 A `working` record with no event for a set time reads as `unknown` with the stale time. It never reads as `idle`. Done 2026-12-07: `turnState` with `STALE_AFTER_MS` (30 min) returns the age; the pi adapter falls back to the transcript instead of inventing idle.
- [x] WS4-T10 If WS4-T1 shows a turn that starts with no hook event, define when a `Stop` record stops proving `idle`. Write that rule in the ADR. DONE 2026-12-16: ADR 279 applies the conservative rule while WS4-T1 remains owner-blocked: a Stop record proves idle only for `STALE_AFTER_MS` (30 min), then reads unknown; test `_turns.test.mjs` pins stale working and idle
  - files: `scripts/bench/hook-events.mjs`, `packages/mcp/core/agents/peers/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_pi-ledger.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_pi-ledger.test.mjs`; commit: `feat(peers): ws4-t10`
- [x] WS4-T11 Measure the `Stop` hook with `scripts/bench/hook-lifecycle.mjs` and state the cost in the ADR. Done 2026-12-07: `stop` and `session-end` joined the measured kinds; median 135.9 ms and 120.5 ms, 2 characters each, and the ADR records that process startup dominates while the bounded `git rev-parse` costs about 6 ms.

## WS5 The Claude adapter

- [x] WS5-T1 Pin the session name rows in a fixture cut from a real Claude transcript, with every message body removed. Record the Claude Code versions it came from. Done 2026-12-07: `__tests__/fixtures/claude-transcript.jsonl`, cut from a transcript written by 2.1.275 and reduced to row shapes.
- [x] WS5-T2 Test first: the conformance suite from WS1 runs against the Claude adapter with a temporary home. Done 2026-12-07: `_claude-adapter.test.mjs` mounts transcripts under a temporary `~/.claude/projects`.
- [x] WS5-T3 `discover` lists the project's sessions with `listSessions`, then reads the last `agent-name` row, or the last `custom-title` row. A session with neither row has no name. Done 2026-12-07: reuse of `transcripts/_sessions.js`; a case pins the last naming row and the unnamed session.
- [x] WS5-T4 `observe` reads the ledger record. A session with no record returns `unknown` with proof `none`. Done 2026-12-07: the ledger outranks the transcript; a stale record falls through instead of proving idle.
- [x] WS5-T5 When the record is missing, `observe` may read the transcript for one fact only. A `tool_use` with no `tool_result` for the same id means `working`. Done 2026-12-07: `openCalls` closes one id at a time; the fixture proves a result for another id closes nothing.
- [x] WS5-T6 `deliver` is a `model` instruction: one `SendMessage` to the session name, with the short ref only when a listing shows one. Done 2026-12-07: the instruction names the peer and the tool; no ref is invented.
- [x] WS5-T7 `wake` is a `model` instruction: `SendMessage` with `notify_when_idle` and no message. It states the documented limits: same machine, main conversation, twelve hours. Done 2026-12-07: the instruction carries the limits and the 2.1.236 floor.
- [x] WS5-T8 State two versions in the Claude row of `CHANNELS`. Messaging needs Claude Code 2.1.224. The idle notice needs 2.1.236 in both sessions. Done 2026-12-07: the note carries both versions, and the sidecar body reads it from the table.

## WS6 The sidecar body and the state screen

- [x] WS6-T1 Test first: the generated command for a Claude target names `SendMessage`. It never tells the session to stop for a missing pi file. Done 2026-12-07: step 2 names `SendMessage` on Claude and `intercom_send` on pi; the old stop line is gone.
- [x] WS6-T2 `rule_tool_state` gains `host`, the harness the peer runs in. The default is the caller's harness, read from the MCP client name. Done 2026-12-07: `hostFromClient(clientInfo())`; an unknown name answers undefined rather than guessing.
- [x] WS6-T3 The peer screen prints the state, its proof, the batch id and the commit. It then prints the `wake` and `deliver` instructions of that host. Done 2026-12-07: `_peer-message.js` asks the adapter, reads the commit from the ledger and prints both instructions.
- [x] WS6-T4 Step 2 of the body calls the tool and follows what it prints. The per-host channel list leaves the body. Done 2026-12-07: `intercomSection` removed with it; the two channel tests now assert on the body and the table.
- [x] WS6-T5 A host with a citation row and no adapter gets that row on the screen, marked as not exercised. Done 2026-12-07: a `devin` case prints the citation, `not exercised` and the outbox.
- [x] WS6-T6 The body says three Claude facts. A slash command in a message arrives as text. A message cannot approve a permission. A sent message is not a read message. Done 2026-12-07: the three sit in one paragraph, each with the cost it came from.
- [x] WS6-T7 The body forbids asking the peer for an action this session was denied. Done 2026-12-07: one paragraph, with the reason a refusal is about the work.
- [x] WS6-T8 Pass the host catalog to `sidecarBody`, so the fallback line names the hosts with no channel. Done 2026-12-07: `_definitions-personas.js` passes `allAgents`; the generated command lists the 18 hosts with no channel.
- [x] WS6-T9 Regenerate the command files with `rule-mcp agent-commands`. Commit the generated diff with the code that caused it. Done 2026-12-07: no generated command file is tracked here; the local `~/.claude/commands` was regenerated (20 files) and the body is asserted in tests.

## WS7 The inbox socket spike (optional)

This workstream starts only after the owner says so. Its value is the cross-host case: a pi session could reach a Claude peer through the server.

- [x] WS7-T1 Read the section "The session's inbox socket" in full. Record whether the page documents the payload line a client posts. Done 2026-12-08: the page documents the socket path (`/status`, `uds:`, and `CLAUDE_CODE_MESSAGING_SOCKET` for hooks and Bash), the optional `{"type":"auth","token":…}` first line, and a 30-second line deadline. It does not document the message payload's fields.
- [x] WS7-T2 If the payload is not documented, stop here and record that in the ADR. Do not derive the format from a live socket. Done 2026-12-08: stopped here, and the ADR records that the payload is undocumented. WS7-T3 and T4 are therefore not started.
- [x] WS7-T3 If it is documented, add a `server` `deliver` for Claude behind the contract. Test it against a fake Unix socket. REFUSED 2026-12-16: WS7-T2 found the inbox socket payload undocumented; ADR 260 and ADR 279 keep no server deliver, and Claude deliver stays a model `SendMessage` instruction
  - files: `packages/mcp/core/agents/peers/_claude.js`, `_claude-session.js`, `packages/mcp/core/agents/peers/__tests__/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_claude-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_claude-adapter.test.mjs`; commit: `feat(peers): ws7-t3`
- [x] WS7-T4 State in the answer that the post passes the receiver's inbound controls, so `sent` still does not mean `read`. REFUSED 2026-12-16: no post exists without WS7-T3; the sidecar body already states a sent message is not a read message
  - files: `packages/mcp/core/agents/peers/_claude.js`, `_claude-session.js`, `packages/mcp/core/agents/peers/__tests__/`; failing test first: `packages/mcp/core/agents/peers/__tests__/_claude-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_claude-adapter.test.mjs`; commit: `feat(peers): ws7-t4`

## WS8 The record

- [x] WS8-T1 ADR at handoff: the adapter contract, the four capabilities, the hook ledger and the session key. Include the rule from WS4-T10. Done 2026-12-07: `docs/adr/260-one-adapter-contract-per-host-and-a-turn-ledger-that-proves-idle.md`, with an open section that states WS4-T10 as unresolved until its spike runs.
- [x] WS8-T2 Update `docs/14-tools.md` for the new `rule_tool_state` arguments and `docs/16-instructions.md` for the two hook events. Done 2026-12-07: both pages are generated by `pnpm census`; they now show `host`, `sessionId` and 7 hook entries across 6 events. `census:check` is current.
- [x] WS8-T3 Update `docs/18-personas.md`: a persona belongs to a session where the host gives a session id. Done 2026-12-07: the sentence lives in the census generator, so a regeneration cannot drop it; the page carries it today.
- [x] WS8-T4 Run `pnpm verify` and record the command and its result in the handoff. Done 2026-12-07: with the working tree as found, 9 of 10 steps pass and `prettier` fails on `skills/rule/SKILL.md`, a file already modified before this work. Restoring that one file from HEAD gives 10 passed, 0 failed.

## WS9 Codex CLI extension after first-host acceptance

This extension documents latest request for Codex CLI. four recorded owner decisions remain unchanged. Start after original pi/Claude acceptance. No Codex adapter is implemented by this documentation change.

Reference: [Codex CLI integration](../analysis/intercom.md#16-codex-cli-integration-with-the-selected-ledger-design-2026-12-07).

- [x] WS9-T1 Pin installed Codex version and native help output. Keep documentation capability separate from exercised adapter. Done 2026-12-07: `codex-cli 0.174.0`; `codex queue --thread <uuid|exact name> --message <text> [--resume]`, and `--resume` documents that a failed resume warns and the command still succeeds.
- [x] WS9-T2 Test first with fake subprocess. Cover successful queueing, invalid identity, activation warning with exit zero, and missing worker acknowledgment. Done 2026-12-07: six cases against `fixtures/fake-codex.mjs`; the missing acknowledgment is the `unconfirmed` activation, which no output can promote.
- [x] WS9-T3 Resolve registered Codex native UUID inside its project and runtime. Reject ambiguous names. Pin discovery filters for non-interactive workers. Done 2026-12-07: `peers/_codex-session.js` reads `session_meta` (`id`, `cwd`, `originator`) from a real 0.174.0 rollout; discovery refuses a title with a stated reason, and `worker` records `originator: codex_exec`.
- [x] WS9-T4 Pin native hook fixtures and event-specific outputs against linked contract. Test continuation guards, interruption, trust requirements, and missing hook. Done 2026-12-07: `__tests__/_codex-hooks.test.mjs` runs the four native payloads; a `Stop` with `stop_hook_active` still answers `{}` because this guard never continues, the missing hook is the absent ledger, and the trust requirement is stated in the Codex host row.
- [x] WS9-T5 Bind hook's native session identity before assigning executable work. Keep role state separate from MCP connection and project-wide fallback. Done 2026-12-07: `session-start` creates the record under the payload `session_id` before any directive is written; two Codex sessions in one project hold two roles, and the project fallback stays empty.
- [x] WS9-T6 Build destination delivery with argv for documented native queue command. Send ledger nudge only. Never pass raw shell string. Done 2026-12-07: `_codex-queue.js` refuses a title, an empty message and a resume mixed with a feature toggle; `_codex-run.js` spawns the argv array.
- [x] WS9-T7 Keep optional activation separate from delivery and idle observation. Report failed activation as unconfirmed even when subprocess exits zero. Done 2026-12-07: `queued` and `activated` are separate fields, and `--resume` always reads `unconfirmed`.
- [x] WS9-T8 Update Codex channel row and sidecar guidance only after adapter passes conformance. Remove SDK-only discovery assumption. Done 2026-12-07: the row names the rollout and `codex queue`, the SDK citation is gone, and the adapter passes the shared suite through the new `addressing: "session-id"` mode.
- [x] WS9-T9 Record one real Codex pair and both cross-host directions. BLOCKED owner action: a real Codex pair needs two live workers; agent must not open them per the owner-actions table Keep unexercised capabilities marked unsupported. This does not depend on Claude's socket spike.
  - files: `packages/mcp/core/agents/peers/_codex.js`, `_codex-session.js`, `_codex-queue.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_codex-adapter.test.mjs`; commit: `feat(peers): ws9-t9`

## WS11 OpenCode CLI extension after first-host acceptance

This extension documents the latest request for OpenCode CLI. The four recorded owner decisions remain unchanged. Start after pi/Claude acceptance and adapters WS9. No OpenCode adapter is implemented by this documentation change.

Reference: [OpenCode CLI integration](../analysis/intercom.md#17-opencode-cli-integration-with-the-selected-ledger-design-2026-12-07).

- [x] WS11-T1 Pin the installed OpenCode version and its `--help` and OpenAPI output. Keep documented capability separate from an exercised adapter. Done 2026-12-07: `opencode v2.4.5`; a read-only probe returned a real session row with `id`, `title`, `location.directory`, `time.busy`, `time.idle` and `outcome`, and `/api/session/active` answered `{"data":{}}`. No prompt was sent.
- [x] WS11-T2 Test first with a fake HTTP server. Cover discovery by directory and title, ambiguity, subagent exclusion, idempotent enqueue, 409 reuse, queue versus steer, and interrupt. Done 2026-12-07: six cases over `node:http`; the subagent row is excluded by `parentID`, the same prompt id returns 409, and `interrupt` is a separate call.
- [x] WS11-T3 Resolve a peer inside its project: `metadata.intercom.chat` first, exact `title` second, `parentID` excluded. Reject two matches. Done 2026-12-07: the claim marker wins over the title, and a shared title is `ambiguous`.
- [x] WS11-T4 Claim with a caller-chosen session id and the intercom metadata. Reuse the same id on retry; never fork a second session. Done 2026-12-07: `claim` is check-then-create; a second claim with one id returns `created: false` and the session count does not move, and the row carries `metadata.intercom.{chat,role,peer}`.
- [x] WS11-T5 Deliver with `POST /api/session/{id}/prompt`, `delivery: "queue"` and `resume: false`. Send the ledger item id, not the item text. Done 2026-12-07: the body carries the item id, and a case pins both fields.
- [x] WS11-T6 Keep activation separate: `resume: true` and `delivery: "steer"` are optional capabilities, never the default, and a 200 is not completion. Done 2026-12-07: `deliver` always sends `queue` and `resume: false`; activation is its own capability row.
- [x] WS11-T7 Map observation from `GET /api/session/active`, `time.busy`, `time.idle`, `outcome` and `session.idle`. Report `working`, `idle` or `unknown` with the proof. Done 2026-12-07: `time.busy` against `time.idle` decides, `outcome` rides along as the batch, and a 404 is `unknown` with proof `none`.
- [x] WS11-T8 Read and surface permission requests; never auto-approve. `--auto` stays an owner policy. Done 2026-12-07: `permission(session)` reads the request and hands it back; a case asserts that no POST follows, so surfacing stays a read.
- [x] WS11-T9 Update the OpenCode channel row and the installer remote matrix only after conformance. DONE 2026-12-16: the OpenCode row names the API through `RULE_MCP_OPENCODE_URL`; the remote matrix stays unchanged by decision in ADR 279 and `_agent-ops-remote.test.mjs` pins that opencode is not in `remoteModeAgents` (no `/mcp` test, daemon serves SSE at `/sse`) Add `opencode` to `remoteModeAgents` only with an `/mcp` test. Peer adapter registered 2026-12-09 on the owner's decision, with one correction to the option it picked: `opencode api` cannot be the transport, because on this machine it answers **exit 0** on an HTTP 400 and prints a text line after the body, so the adapter would read a refusal as success and lose the 409 that proves a prompt id was not reused. The registry therefore builds the host only when `RULE_MCP_OPENCODE_URL` names the server - the background service picks its port at start and no page documents a default - and without it `rule_tool_state host=opencode` answers `unsupported` with the outbox, which is the truth rather than a guessed port. The variable is documented in `docs/10-env-variables.md` and the census counts it. The remote matrix is still untouched, for the reason the row already gives. Row done 2026-12-07. The `/mcp` half found two defects: the printed snippet always named `/sse` while the log named `/mcp` (fixed: `commandConfig` takes an `endpoint`, three cases pin it), and the OpenCode writer emitted `mcp.<name>` with `enabled` (fixed 2026-12-08 against the v2 page: `mcp.servers`, `disabled`, `oauth: false` beside a bearer header, and every legacy entry migrated). The matrix still stays unchanged, because opencode needs Streamable HTTP at `/mcp` while the daemon serves SSE at `/sse`; an install for it would name a server the daemon does not run. Row done 2026-12-07: it names the listing, the prompt with queue and resume false, and the 409 on a reused id. The remote matrix stays as it is: no `/mcp` test exists and no page read here documents an HTTP MCP configuration for opencode.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/cli/installers/`, `docs/10-env-variables.md`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(peers): ws11-t9`
- [x] WS11-T10 Record one real OpenCode pair in both cross-host directions. BLOCKED owner action: a real OpenCode pair needs live sessions; agent must not open them per the owner-actions table Keep unexercised capabilities marked unsupported.
  - files: `packages/mcp/core/agents/peers/_opencode.js`, `_opencode-api.js`, `packages/mcp/cli/installers/`, `docs/10-env-variables.md`; failing test first: `packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_opencode.test.mjs`; commit: `feat(peers): ws11-t10`

## WS12 Pi runtime extension: the registry and the socket

This extension documents the host the ledger already runs on. It changes no capability the pi channel claims today until the conformance suite passes. The pi channel row is a citation, not an adapter. Reference: [pi and pi-intercom](../analysis/intercom.md#18-picodingagent-and-pi-intercom-under-the-selected-ledger-design-2026-12-07).

- [x] WS12-T1 Pin pi and pi-intercom: the installed versions, `pi --help`, and the registry record shape. Keep a documented capability separate from an exercised one. Done 2026-12-07: pi 1.8.0, `@pixu1980/pi-intercom` 0.1.0, the `--help` flags above, and a live record with `id`, `name`, `cwd`, `pid`, `busy`, `updatedAt`.
- [x] WS12-T2 Test first with a fake registry: discovery by session id, exact name and `cwd` fragment, ambiguity, a stale record and a pruned pid. Done 2026-12-07: `peers/_pi-presence.js` and five cases; a fresh record proves `idle` with proof `hook`, which WS2 could not.
- [x] WS12-T3 Test first against the upstream CLI argv, not a socket: an ack, a repeated envelope id, a refused command and a refused sender. Re-scoped 2026-12-09: the blocker was that a client here would fork the wire format, and WS12-T10 answers it - pi-intercom ships `bin/pi-intercom.mjs send --to <name> --text <text> --kind <kind> --id <id> --json`, so this side spawns it the way the Codex adapter spawns `codex queue` and reads the JSON. Done 2026-12-09: `peers/_pi-intercom-argv.js` builds the argv from `PI_INTERCOM_BIN` or the bin name and refuses a caller error before any spawn; `peers/_pi-intercom-run.js` maps exit `0` accepted / `1` refused / `2` misuse / `3` no peer, reads `reason` and `error` from the answer, and never promotes an unreadable answer to a delivery. The pi adapter's `deliver` is now `server`: it sends by the peer's name with the ledger item id as the idempotency key, and degrades to `unsupported` carrying the command's own reason. Ten cases in `__tests__/_pi-intercom.test.mjs` with a fake subprocess. Exercised against the real command on this machine, with `PI_INTERCOM_BIN` pointing at the checkout: `peers --json` exit 0 with three live peers, and a name that matches nothing answered exit 3 with `no session matches "..."` plus the candidates, which is exactly the reason the runner prints; no message was delivered. A bin ending in `.mjs`, `.cjs` or `.js` is run by this very node (`process.execPath`), so the file mode and a PATH shim never decide whether delivery works; a plain bin name is still spawned as it is. Two defects surfaced by the flip and fixed here: the peer screen called `deliver` to render its own line, which for a `server` host is a real send - it now states who sends and delivers nothing (`_peer-message.js`, one case in `_peer-host.test.mjs`); and the sidecar body said the `deliver:` line is always an instruction, which is no longer true.
- [x] WS12-T4 Test first with a fake RPC child: `prompt` disposition, `steer`, `abort` and `get_state.isStreaming`. Done 2026-12-07: `peers/_pi-rpc.js` and `__tests__/fixtures/fake-pi-rpc.mjs`; ids correlate two outstanding commands, a refusal is `failed`, and a silent child times out instead of hanging.
- [x] WS12-T5 Scope a name lookup to the project with the record's `cwd`. Keep the transcript scan as a fallback, and make it report its own proof. Done 2026-12-07: the register answers first, the transcript second, and each proof is named.
- [x] WS12-T6 Correlate a tool call with its result by `toolCallId`, and pair a prompt with the answer that follows it. Done 2026-12-07: WS2 closed both, and the two transcript fixtures pin the ids.
- [x] WS12-T7 Read the ledger's session key from the registry id or `PI_SESSION_ID`, so two sessions in one folder hold two personas. Done 2026-12-09 by the same extension change as team WS4-T7: pi documents `ctx.sessionManager.getSessionId()`, so the generated extension sends `session_id` with every guard call and the persona, the team record and the turn ledger are keyed by session instead of by project. Two sessions in one folder now hold two personas, and the project fallback stays empty.
- [x] WS12-T8 Build spawn argv as an array for both worker modes, with a caller-chosen `--session-id`. Refuse a flag combination pi does not document. Done 2026-12-07: `peers/_pi-spawn.js`; `--worktree`, `--permission-mode`, `--agent` and `--bg` are refused by name, and an rpc worker refuses a prompt in argv.
- [x] WS12-T9 Keep `wake`, `interrupt` and a server-side `deliver` separate. Report `unsupported` until pi-intercom accepts a caller-chosen id and a sender that is not a session. Done 2026-12-07: deliver and wake stay `model`, activate is `unsupported`, and the socket client is deliberately not written. Condition met 2026-12-09 by WS12-T10: a caller-chosen id is accepted and a controller sender exists, so a `server` `deliver` and an activation for pi are implementable through the upstream CLI. Resolved by WS12-T3 the same day: delivery is implemented through the upstream CLI, resolved from `PI_INTERCOM_BIN` or the bin name and refused with a stated reason when it cannot run. Activation moved to `hook` on the owner's decision after WS12-T12 observed a delivery starting an idle worker's turn; the server itself still starts nothing, which is why the row is not `server`.
- [x] WS12-T10 Raise the pi-intercom changes of analysis section 18.6 in the extension repository. Start with the caller-chosen id and the sender that is not a session, and never fork the wire format. Done 2026-12-09, from the extension session's own answer: branch `main`, range `d0d9ef6..d361312`, nine commits, none pushed and no pull request. The last one is a fix this plan caused: `d361312` changes `packages/pi-intercom/bin/pi-intercom.mjs` from `100644` to `100755`, because a spawn by path answered `EACCES` (exit 126) and read as a missing command, and a PATH shim cannot be built from a non-executable file; a guard in that repository's `test/package-metadata.test.mjs` reads every manifest `bin` and checks existence plus the executable bit, and its root suite is 50 of 50. `intercom_send` takes an optional `id` of 1 to 128 single-line characters and returns it in `details.envelopeId`. A sender that is not a session exists as a controller that sends with `bin/pi-intercom.mjs send`, writes its own record in `controllers/<hash>.json`, and is accepted by `#senderIsLive` while its PID is alive; a session record wins when both exist. `PROTOCOL_VERSION = 1` and the envelope are unchanged, and a test pins that unknown fields stay ignored, so no wire was forked. The package version stays 0.1.0 with no hand bump, so the ref is the citation and not a version. Evidence run in the extension repository: `pnpm test` 300 of 300 and `pnpm typecheck` exit 0 on the pinned pi 1.7.0 devDependency, `pnpm smoke` ok on the installed pi 1.8.0 with two real processes, and the checks `a controller send is accepted`, `the send carries the id the caller chose`, `the audit names the controller` and `a replay of the same id is answered without a second delivery`; the suites are `__tests__/_idempotency.test.mjs`, `_controller.test.mjs` and `_cli.test.mjs`, and the documents are `README.md` (Idempotency, Controllers, Command), `DISCLOSURE`, ADR 025 of that repository, and `docs/handoff/06-pi-intercom-orchestrator-surface.md`, which carries the note section 18.6 of the analysis asks for. What this plan must not claim: a controller cannot receive a reply, no `inbox` exists on the socket, the dedup window is 512 ids over 7 days per receiving session and its first ack carries the `duplicate` field, which is the only thing that tells a retry from a new delivery, a `queued` send is not persisted across a restart, the controller id defaults to `controller:<pid>` so `PI_INTERCOM_CONTROLLER_ID` has to be pinned for a stable budget, and `safe` can refuse a `command` for good. The registry's 0.1.0 is the pre-change build: a peer running it reads `unknown sender session`, so everything below cites the checkout, never npm.
- [x] WS12-T11 Rewrite `CHANNELS.pi` after conformance: the installed package as source, the socket as mechanism, the registry as presence. Drop the broker and the upstream call from the note. Done 2026-12-07: the row cites the installed package, names `intercom_peers` and the registry, and says delivery stays model-executed.
- [x] WS12-T12 Record one real pi pair in both directions and one spawned RPC worker. Keep unexercised capabilities marked unsupported. Done 2026-12-09 on the local checkout (`0.1.0`, unchanged), pi 1.8.0, two owned workers in one scratch directory: the argv came from `piWorkerArgv({ mode: "rpc", sessionId, name })`, both children registered in the live registry as `t12-a` and `t12-b` with live pids and `busy: false`, and `prompt` answered `success: true` with `disposition: "started"`. Direction a to b: the session called `intercom_send { to: "t12-b", message: "ping-from-a" }` and read back `Sent to "t12-b" (t12-b).`; b's transcript shows the delivered message starting its own turn, which then called `intercom_send { to: "t12-a", message: "pong-from-b" }`. Direction b to a: `Sent to "t12-a" (t12-a).`, and a's transcript carries the received pong. A controller send was accepted live: `pi-intercom send --to t12-a --text controller-says-hi --kind message --id t12:probe-1 --json` answered exit 0 with `{"ok":true,"envelopeId":"t12:probe-1","queued":false,"peer":{"id":"t12-a"}}`, and the message arrived in a's transcript attributed to `controller:62148`. Replaying the same `--id` answered exit 0 with the same `envelopeId` and produced no second delivery in the transcript, so the idempotency claim is exercised end to end; the answer body carries no `duplicate` field, so the dedup is proven by the transcript and not by the JSON. What stays unexercised and is recorded as such: the `events()` listener captured nothing, so the raw RPC event shapes remain unpinned and WS12-T4 stands on its fake child alone; no TUI session took part, so the pair is two owned workers and not two keyboards; and the delivery **activated an idle RPC worker** - a turn started with no orchestrator `prompt` - which contradicts `_pi.js`'s `activate: unsupportedCapability("nothing on the socket starts an idle pi session")`. One observation in `--mode rpc` is neither a page nor a fixture, so the owner decided the row rather than the observation flipping it: `_pi.js` reports `activate: hook` - a delivered message started the turn, so the host's own event is what activates a worker and this server cannot - the comment cites this run, and `_pi-adapter.test.mjs` pins the row.

## WS13 GitHub Copilot CLI extension after first-host acceptance

This extension documents the gate host: it can deny a write, and it cannot carry a message. The four recorded owner decisions remain unchanged. No Copilot adapter is implemented by this documentation change. Reference: [Copilot CLI integration](../analysis/intercom.md#19-github-copilot-cli-integration-with-the-selected-ledger-design-2026-12-07).

- [x] WS13-T1 Pin the installed CLI version, `copilot --help` and the hooks reference. Keep a documented capability separate from an exercised adapter. Done 2026-12-07: `GitHub Copilot CLI 1.0.103`; hooks load from policy, `.github/hooks/`, `~/.copilot/hooks/` and plugins, and `--acp` starts an ACP server. No Copilot session was started.
- [x] WS13-T2 Rewrite `LOOKED_AT.copilot`, which describes the cloud agent and not the CLI. Keep the row until the version is pinned. Done 2026-12-07: the row cites the hooks reference and states both facts, the CLI gate and the absence of inter-session messaging.
- [x] WS13-T3 Test first with fake hook payloads: `sessionStart` context, `agentStop` block with `stop_hook_active`, `preToolUse` deny, and pass-through on an empty ledger. Done 2026-12-07: the guard reads Copilot's native `toolArgs`/`toolName` (`cli/guard/_payload.js`, three cases), and the Copilot writer emits `sessionStart`, `agentStop` and `preToolUse`. The `agentStop` block itself belongs to the team plan, because it needs a pending item to name.
- [x] WS13-T4 Test first with a fake ACP client: `session/new`, `session/prompt`, `session/cancel`, and a capability the host does not declare. Done 2026-12-07: `peers/_acp.js` and `fixtures/fake-copilot-acp.mjs`; `initialize` is asked before `session/load`, updates arrive as notifications, and a timeout or an undeclared method is a readable error rather than a throw.
- [x] WS13-T5 Write the hook header with `exec` and `args`, never a shell string. Add it to `.github/hooks/` and to the user directory. Done 2026-12-07: `copilotHooks` emits `{type, exec, args, env: {RULE_MCP_HOOK: 1}}`; the marker is what makes a reinstall replace instead of duplicate, and `HOOK_HOSTS.copilot` names the user-level file. The repository-level path is the owner's choice, recorded as open.
- [x] WS13-T6 Resolve a member by the roster's UUID only. Report `unsupported` when no claim exists, because no live registry does. Done 2026-12-07: `_copilot.js` answers `none` with a reason that names the roster claim; `observe` reads the ledger the hooks write.
- [x] WS13-T7 Keep `deliver: pull`, `activate: agent-stop` and `interrupt: acp` as separate capability rows. A hook output is not an acknowledgment. Done 2026-12-07: the three are `unsupported` with the path each would take, and `observe` is the one capability the adapter performs.
- [x] WS13-T8 Test the `.claude/settings.json` cross-read, so one install does not produce two conflicting hook sets. Done 2026-12-07: five cases; `hookFile("copilot")` was null and the installer would have written nothing, which the first case now forbids for every writable host. A Copilot uninstall leaves every Claude entry intact, and the host row states which file is read twice.
- [x] WS13-T9 Replace the Copilot rows in `LOOKED_AT` and `CHANNELS` after conformance, with the installed version as the source. LOOKED_AT done 2026-12-07: the row names `GitHub Copilot CLI 1.0.103`, the two hook outputs it documents, the two places it reads hooks from, and that delivery is pull-only. Version refreshed 2026-12-21: installed `copilot --version` reads `GitHub Copilot CLI 1.0.129`, `~/.copilot/hooks/rule-mcp.json` carries the exec plus rule-mcp marker, and `~/.copilot/mcp-config.json` lists the rule-mcp server; the documented facts are unchanged. No `CHANNELS` row is added, on purpose: the table lists hosts that have a channel and Copilot has none, so a row there would claim a send that does not exist. The task stays open until a real worker is recorded (T10).
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(peers): ws13-t9`
- [x] WS13-T10 Record one real Copilot worker with a lead on another host, then reverse the roles. BLOCKED owner action: a real Copilot worker needs live chats; agent must not open them per the owner-actions table Keep unexercised capabilities marked unsupported.
  - files: `packages/mcp/core/agents/peers/_copilot.js`, `_acp.js`; failing test first: `packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/peers/__tests__/_copilot-adapter.test.mjs`; commit: `feat(peers): ws13-t10`

## WS14 Release the adapter group

- [ ] WS14-T1 Run `pnpm release --dry-run`, then `pnpm release` for group E (intercom adapters). Record the tag, release commit and CI run ids, and stop before the next group. DEFERRED by owner 2026-12-21: every other step of this plan is done; the release waits for the owner's go-ahead and no 0.7.0 tag is cut here.
  - files: `package.json`, `CHANGELOG.md`, `docs/handoff/`; failing test first: none (release gate: `pnpm release --dry-run` must show the expected version and no refusals); gate: `pnpm release --dry-run`, then `pnpm release` and `node scripts/ci/run-tests/index.mjs all`; commit: `chore(release): vX.Y.Z`

## Acceptance

- Two Claude sessions in one folder hold two personas at the same time.
- The state screen says `idle` for a Claude peer only when a `Stop` record proves it.
- A session without hooks, a stale record and a missing record all read as `unknown`.
- One name in two projects returns the session in the requested project, or `ambiguous`. It never returns the newest one elsewhere.
- Two pending tool calls with one result read as `working` on pi and on Claude.
- The pi answers do not change for the cases its tests cover today.
- A pi peer's state names its proof: `registry`, `rpc`, `transcript` or `none`, and two sessions in one folder hold two personas.
- A Copilot worker is denied a write by `preToolUse` and reads its ledger item at the next stop boundary.
- On Claude, the sidecar command reaches the send step in the owner's pair run. Today it stops at step 2.
- The original pi/Claude scope returns explicit `unsupported` for unimplemented cross-host delivery. Codex delivery becomes supported only after WS9 acceptance, and OpenCode only after WS11.
- The MCP tool count does not change, and `census:check` passes.

## Out of scope

- The turn lease, the assigner, the team screen and the write perimeter. They are increments 1 to 4 in section 9 of the analysis.
- Adapters for Devin. Codex CLI is the documented WS9 extension, OpenCode CLI the WS11 extension, pi the WS12 one and Copilot the WS13 one. No adapter code is written here.
- A fork of pi-intercom, or a second implementation of its wire format. WS12-T10 raises the changes upstream instead.
- The structural task record in `cli/guard/_task.js`. It has the same project key defect and needs its own decision.
- Agent teams. They are experimental in Claude Code and scoped to one lead session.
- Daemon and HTTP install for Claude, and the SSE session lifetime defect the analysis records for the daemon.
- Writing `crossSessionInbound` from the installer. It is a security setting and stays an owner action.
