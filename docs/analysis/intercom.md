# Intercom: multi-agent orchestration, roles and server capacity

Status: `draft for review`.
Written 2026-12-06 on branch `feat/intercom`.
Second pass 2026-12-07: the channel table and the peer reader were read against the code and against the opencode API. And section 11 records what holds, what does not, and which increments move first.
Third pass 2026-12-07: the MCP daemon was read against the. The installer and the session registry, and section 12 answers whether a daemon makes intercom a multi-harness orchestrator or only a longer-lived ledger.
Audience: a person and any coding agent reviewing the design. Every claim names the file or the command it was read from, so a reviewer can re-run it and disagree with evidence.

Integration update 2026-12-07: section 16 reviews both new plans and documents Codex CLI hooks, queue delivery, and worker binding. Section 17 records the OpenCode API and its CLI. Fourth pass 2026-12-07: section 18 reviews that pass and documents the pi and pi-intercom runtime, its registry and socket, and the changes pi-intercom needs. Fifth pass 2026-12-07: section 19 reviews that pass and documents GitHub Copilot CLI, its hook gate and its missing channel.

## 1. What this document answers

1. Does an orchestration mechanism exist that puts more than one agent on the work, each with a role?
2. Which roles does a whole application need, which a feature, which an audit?
3. How would the flows be managed?
4. Can the MCP server carry a team at this scale?

The short answer: the mechanics exist for a small team with a lead and a reviewer. The roles exist as review lenses, not as actors with a write perimeter. The server is not the bottleneck; tokens and human attention are.

## 2. Evidence base

| Claim                                                                                     | Evidence, re-runnable                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 16 role personas, all active                                                              | `node --import ./scripts/alias-hook.mjs -e 'import("./packages/mcp/core/review/roles/index.js").then(m => console.log(m.allRoles().length))'`                                                 |
| A persona runs audit / review / plan, not implementation                                  | `packages/mcp/core/agents/commands/_personas.js`: every body builds around `rule_tool_plan` and `rule_tool_impersonation`                                                                     |
| Five intercom channels with a citation each                                               | `packages/mcp/core/agents/_intercom-hosts.js` (`CHANNELS`), tested by `packages/mcp/core/__tests__/_intercom.test.mjs`                                                                        |
| A peer is found by the name a person gave the chat                                        | `packages/mcp/core/agents/_peer.js`, `findPeer`                                                                                                                                               |
| The transcript proves one state only                                                      | `packages/mcp/core/agents/_peer.js`, `peerState`: an unanswered tool call is `working`, everything else is `unknown`                                                                          |
| SSE serves one process for many sessions, `MAX_SESSIONS = 256`                            | `packages/mcp/transport/sse/_state.js`                                                                                                                                                        |
| Idle reclaim after 10 minutes                                                             | `packages/mcp/core/session/_reclaim.js`, `IDLE_RECLAIM_MS = 600000`                                                                                                                           |
| 100 swallowed errors per second means the process exits                                   | `packages/shared/utils/_storm-guard.js`, `STORM_LIMIT`                                                                                                                                        |
| The tokensave index is about 67 MB, 24827 nodes, 2739 files, incremental sync about 0.3 s | `tokensave_status` in this repository                                                                                                                                                         |
| Every commit pays about 0.3 to 0.9 s in hooks (sync plus census)                          | measured in this session while committing                                                                                                                                                     |
| The sidecar refuses to send while the peer is inside a tool                               | `rule_tool_state peer=<name>`, `packages/mcp/core/agents/_peer-message.js`                                                                                                                    |
| The opencode row names a real API, but its `peers` field points at agents, not sessions   | `https://opencode.ai/docs/build/api`, read 2026-12-07: `GET /api/agent` lists agents; `GET /api/session` and `/api/session/active` list sessions; `POST /api/session/{id}/prompt` sends       |
| Peer state is readable from pi only                                                       | `packages/mcp/core/agents/_peer.js` (`PI_SESSIONS`, `findPeer`); `packages/mcp/tools/state/_state.js` (`peer` branch); `packages/mcp/tools/state/_register.js` (no agent field)               |
| The repository already enumerates opencode sessions                                       | `packages/mcp/core/agents/transcripts/_sessions.js` (`opencodeSessions`); `.../transcripts/_registry.js` (`AGENT_TRANSCRIPTS`)                                                                |
| opencode writes a session title and a directory to disk                                   | `~/.local/share/opencode/storage/session/<projectID>/<sessionID>.json`: `title`, `directory`, `parentID`, `time.updated`                                                                      |
| The generated command omits the fallback host list                                        | `packages/mcp/core/agents/commands/_definitions-personas.js` (`sidecarBody({ personas })`); `.cursor/commands/rule-sidecar.md`                                                                |
| The fallback file the command names does not exist                                        | `docs/sidecar/` is absent; `OUTBOX` is a string in `_intercom-hosts.js`; WS5-T2 is open                                                                                                       |
| `intercomFor` is called only by the test                                                  | `grep intercomFor packages scripts` returns the definition and `core/__tests__/_intercom.test.mjs`                                                                                            |
| The channel test proves prose, not a channel                                              | `packages/mcp/core/__tests__/_intercom.test.mjs` (URL prefix and note length, no send)                                                                                                        |
| The plan's ADR references name unrelated decisions                                        | `docs/adr/256-*` is the tokensave hook record; `docs/adr/257-*` is the ASCII rewriter record; the citation-table ADR (WS6-T1) does not exist                                                  |
| The daemon runs the legacy SSE transport, not Streamable HTTP                             | `packages/mcp/cli/daemon/_service-shared.js` (`serve --transport sse`); `packages/mcp/transport/http/index.js` says HTTP supersedes SSE and SSE is a back-compat alias                        |
| Daemon mode is verified for two hosts only                                                | `packages/mcp/cli/installers/_catalog.js` (`remoteModeAgents = pi, vscode`); `packages/mcp/cli/install/_agent-ops.js` (`checkRemoteSupport` errors for every other host)                      |
| Each connection owns a Server instance, and the registry holds no metadata                | `packages/mcp/transport/sse/_sse-route.js`: `createServer()` per stream, `registry.add(id, { close })`                                                                                        |
| No tool reads the live session registry                                                   | `grep` for `transport` or `session-registry` under `packages/mcp/tools` and `packages/mcp/core` returns nothing                                                                               |
| Client identity is one module-level value, not one per session                            | `packages/mcp/server/_client-info.js`; `packages/mcp/core/telemetry/recorder/_session.js` (`_client`, `_session`)                                                                             |
| SSE sessions are closed one hour after connecting, because `touch` never matches          | `packages/mcp/transport/sse/_message-route.js` matches `/message/<id>`, but the SDK posts to `/message?sessionId=<id>` (`@modelcontextprotocol/sdk`, `sse.js`); `DEFAULT_IDLE_MS = 3_600_000` |
| The HTTP transport has no idle sweep                                                      | `packages/mcp/transport/http/_mcp-route.js` deletes a session only on `transport.onclose`                                                                                                     |

## 3. The roles we have, and the gap

The table below is the committed catalog: nineteen personas, all `active` (`git ls-tree --name-only HEAD personas/`).

The working tree carries 16 active roles today, and [personas-catalog](personas-catalog.md) records the reduction and its floor.

| id            | role                                      | id             | role                                        |
| ------------- | ----------------------------------------- | -------------- | ------------------------------------------- |
| `a11y`        | Accessibility Expert                      | `auth`         | Authentication and Identity Engineer        |
| `ai`          | AI Engineer                               | `architect`    | Software Architect                          |
| `backend`     | Backend and API Design Engineer           | `data`         | Data Engineer                               |
| `devops`      | DevOps, Release and Distribution Engineer | `devx`         | Developer Experience and Toolchain Engineer |
| `docs`        | Senior Documentation Engineer             | `frontend`     | Frontend Platform Engineer                  |
| `i18n`        | Localization Engineer                     | `oss`          | Open Source Steward                         |
| `performance` | Performance Engineer                      | `privacy`      | Privacy and Compliance Engineer             |
| `qa`          | QA and Test Engineer                      | `security`     | Security Engineer                           |
| `simplicity`  | Staff Engineer for Simplicity             | `supply-chain` | Supply Chain and Licensing Engineer         |
| `ui`          | UI/UX Lead                                |                |                                             |

The gap is not the list. It is that a role today is a **lens**, never an **actor**:

- a persona reads, judges and writes documents; nothing in the product lets it claim a work item and own a set of paths;
- there is no write perimeter per role, so nothing stops `qa` from editing `src/`;
- there is no assigner that reads a plan and proposes "this step goes to this role";
- there is no team view: `rule_tool_state peer=<name>` looks at one session.

## 4. Roles per scope

### 4.1 A whole application

| Group   | Roles                                                                   |
| ------- | ----------------------------------------------------------------------- |
| Shape   | `architect`, `ui` (designer), `simplicity` (staff review)               |
| Build   | `frontend`, `backend`, `data`, `auth`                                   |
| Ship    | `devops`, plus `supply-chain` and `oss` when the project is distributed |
| Assure  | `qa`, `security`, `performance`, `design`, `i18n`, `privacy`            |
| Explain | `docs`                                                                  |

Fifteen of the nineteen cover this scope. The four left out are situational: `ai` only for AI features, `devx` for toolchain work, `oss` and `supply-chain` only when publishing.

### 4.2 A feature

| Step      | Role                                                                              | Rule                                    |
| --------- | --------------------------------------------------------------------------------- | --------------------------------------- |
| Design    | `architect`, or `simplicity` when the change is small                             | one of the two, never both              |
| Implement | the owner of the surface: `frontend`, `backend`, `data` or `ai`                   | exactly one owner per step              |
| Gate      | `qa`                                                                              | every feature                           |
| Guard     | exactly one of `security`, `design`, `performance`, `privacy`, chosen by the risk | one guardian per feature, not the panel |
| Explain   | `docs`, when the change is user-facing                                            | optional                                |

The rule that keeps a feature affordable is in the table: **one guardian, chosen by risk**. Running all four guardians on every feature is how a team turns a two-hour change into a two-day one.

### 4.3 An audit

| Step              | Roles                                                                          |
| ----------------- | ------------------------------------------------------------------------------ |
| Frame             | `architect` and `simplicity`, neither of whom wrote the code                   |
| Inspect by domain | `security`, `design`, `performance`, `privacy`, `supply-chain`, `i18n`, `docs` |
| Coverage          | `qa`, on the tests the change added                                            |
| Chair             | `simplicity`, merging findings and removing duplicates                         |

The invariant: **the auditor is not the author**. A session that wrote the code cannot audit it in the same context, because it will defend its own choices. This is the strongest reason the sidecar pattern exists.

## 5. Flow schemas

### P1 - Pair: a peer and a sidecar

```text
user -> [peer "Video Engine"]              writes, tests, commits
             |  channel: intercom, or outbox
             v
   [sidecar "Video Engine Sidecar"]        reads the batch, runs the gates,
             |                             refutes, sends ONE instruction
             v
        peer works again ... one session at a time
```

This is the flow that ran for real, and the flow the current `feat/intercom` branch serves.

### P2 - Team: a lead and workers

```text
              [lead: architect] holds the plan, assigns steps
                 |            \
    plan step is the contract  \  docs/sidecar/team.md (single writer)
                 v              v
     [worker frontend]   [worker backend]   [worker data]   write in parallel
                 \              |              /
                  v             v             v
              [sidecar reviewer] gates, verdict, one command back
                           |
                           v
                [lead] advances the plan (rule_tool_next)
```

Golden rule: **the contract is the file, not the chat**. A worker receives a plan step plus its path perimeter. The lead does not converse with workers; it hands a step and waits for a verdict.

### P3 - Pipeline: one feature through five roles

```text
architect (design) -> owner (implement) -> qa (gate) -> guardian (risk) -> docs
        ^                   |                 |              |              |
        +---- one return path only, the guardian's verdict ---+--------------+
```

The single return path is the design choice: a pipeline with five independent return paths is a team with five ways to stall.

### P4 - Audit panel

```text
[auditor A] [auditor B] [auditor C]   each on one domain, blind to the others
        \        |        /
         v       v       v
        [chair: simplicity] merges, removes duplicates, asks for evidence
```

## 6. What each flow needs, and what exists

| Mechanism                             | Exists        | Where                                                                            |
| ------------------------------------- | ------------- | -------------------------------------------------------------------------------- |
| Run the persona trio                  | yes           | `/rule-planning <persona> [prompt]`: audit, then review, then plan               |
| Advance a plan step                   | yes           | `rule_tool_next`                                                                 |
| Read a peer's state                   | yes           | `rule_tool_state peer=<name>`                                                    |
| Send to a peer                        | yes, per host | `CHANNELS` in `_intercom-hosts.js`: pi, Claude, Codex, Devin, opencode           |
| A fallback with no channel            | yes           | `docs/sidecar/outbox.md`                                                         |
| One writer for the orchestration area | partly        | `docs/sidecar/` is stated as the only area a sidecar writes; nothing enforces it |
| A shared turn token                   | **no**        | only Claude offers an idle notice; everywhere else the transcript is read        |
| A write perimeter per role            | yes, asks     | `core/team/_perimeter.js`: reads the path, never the command                     |
| An assigner                           | yes           | `rule_tool_team action=assign`, lead-only, one step at a time                    |
| A team view                           | **no**        | `peer=` looks at one session                                                     |
| Objective gates as the contract       | yes           | `rule_tool_check`, `audit:gate`, `census:check`, `pnpm verify`                   |

## 7. Server capacity

| Aspect             | Today                                                                                                                          | Evidence                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| Processes          | stdio: one process per chat. Daemon or SSE: one process for all, `MAX_SESSIONS = 256`                                          | `transport/sse/_state.js`   |
| Memory per process | Node plus SDK plus in-memory caches; the tokensave index is about 67 MB, 24827 nodes, 2739 files, incremental sync about 0.3 s | `tokensave_status`          |
| Idle               | reclaim after 10 minutes of inactivity                                                                                         | `IDLE_RECLAIM_MS = 600000`  |
| Errors             | 100 swallowed errors per second and the process exits; the client respawns it                                                  | `STORM_LIMIT`               |
| Hooks              | every commit pays about 0.3 to 0.9 s: tokensave sync plus census                                                               | measured                    |
| Caches             | tool cache, decision cache, compression, gateway receipts                                                                      | `core/cache/`, `core/text/` |

Consequences:

- six stdio chats are six processes, six separate caches, six clients against the same index. The daemon or SSE mode is one process, one shared cache and one index. That is the right shape for a team;
- the bottleneck is not the server. It is **tokens** (each worker needs its own context) and **human attention** (someone has to read the verdicts).

### Where it breaks first, in order

1. **Tokens.** No server-side mitigation beyond compression and the caches. A team of five doubles or triples the bill.
2. **Two sessions committing at once.** `census` and `CHANGELOG` are generated, so both sessions stage the same files. Mitigated today by the hooks and by `scripts/ci/commit-scopes`, which refuses an index that carries another group's work.
3. **Two sessions writing the same file.** Nothing prevents it. The lock has to exist before the parallel workers do.

## 8. Verdict

**Yes for 2 to 4 agents on one repository, with a lead and a sidecar.** The mechanics are in place:

- one persona operation per role, through `/rule-planning`;
- plan steps that advance, through `rule_tool_next`;
- a peer state that never claims idleness, through `rule_tool_state peer=`;
- a channel per host, with a citation, and an outbox when there is none;
- `docs/sidecar/` as the orchestration area;
- gates that are the same for every agent: `rule_tool_check`, `audit:gate`, `census:check`, `pnpm verify`.

**Not yet for 8 to 10 agents that organize themselves.** Four primitives are missing, and they are the four below.

## 9. The five increments, in order of value

| #   | Increment                                                                                  | Why it is first                                                                                   |
| --- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| 1   | `docs/sidecar/turn.json` with claim and release                                            | the turn token works on every host, not only on Claude; this is the primitive the real run lacked |
| 2   | `rule_tool_state team=`                                                                    | one screen for N sessions: name, state, last prompt                                               |
| 3   | A team tool (name open): read the plan, propose step to role, write `docs/sidecar/team.md` | turns the plan into assignments instead of a conversation                                         |
| 4   | A write perimeter per role, enforced by the guard hook                                     | a role becomes an actor with a boundary                                                           |
| 5   | A verdict signer for the audit panel                                                       | the chair needs to know who owns a finding                                                        |

## 10. Open questions for the reviewer

Each question has a default in brackets. Answer in a comment on the pull request, or edit this file on the branch.

1. **Team size.** Is the target 2 to 4 agents, or does a real project need 8 today? [default: 2 to 4, because review bandwidth is the limit]
2. **Turn token storage.** A file in `docs/sidecar/turn.json`, or a socket served by the guard daemon? [default: the file, because it survives a crash and every host can read it]
3. **Write perimeter.** A path allowlist per role in a data file, or per plan step in the plan itself? [default: per role, because a plan step inherits its role]
4. **Assignment.** Should the assigner propose one step at a time, or the whole plan at once? [default: one step, because a wrong assignment costs one step to undo]
5. **Guardian choice.** Fixed by the surface (frontend implies `design`), or chosen by the change's risk each time? [default: chosen by risk, with the surface only narrowing the candidates]
6. **Audit independence.** Is a fresh session required for the auditor, or is a context that never wrote the code enough? [default: a fresh session, because a shared context defends its own choices]
7. **Failure path.** When a worker dies mid-step, does the lead reassign, or does a person decide? [default: the lead reassigns once, then asks]
8. **Cost ceiling.** Is there a token budget per team run that stops the run, or is cost reviewed afterwards? [default: reviewed afterwards, because a hard stop mid-plan leaves the tree half-changed]

## 11. Second pass: the seam read against the code (2026-12-07)

### 11.1 How this pass was run

- branch `feat/intercom`; the files were read from the working tree because the index served `main` and reported them as stale;
- `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/__tests__/_intercom.test.mjs`: 3 pass, 0 fail;
- `https://opencode.ai/docs/build/api` fetched on 2026-12-07;
- `~/.local/share/opencode/storage/session` listed and one session JSON opened on this machine.

### 11.2 What intercom is in code

`CHANNELS` is data (`_intercom-hosts.js:18-54`) and `intercomSection` renders it as prose (`_intercom.js:55-71`). `intercomFor` (`_intercom.js:45-47`) is called only from the test. There is no `send`, no `probe`, no adapter registry: the production path is a sentence a model reads and then executes with a native tool. The table is a capability statement, not a transport.

The consequence is narrow but decisive: "compatible with opencode" is a claim about a sentence. It can be true for the API and still false for the command, because nothing in the server can perform the send.

### 11.3 The opencode row, checked against the page

The page the row cites lists the operations below.

| Operation                                         | Effect               |
| ------------------------------------------------- | -------------------- |
| `GET /api/agent`                                  | List agents          |
| `GET /api/session`                                | List sessions        |
| `GET /api/session/active`                         | List active sessions |
| `POST /api/session/{sessionID}/prompt`            | Send message         |
| `POST /api/experimental/session/{sessionID}/wait` | Wait for session     |

The send half is correct: the sessions API can receive a prompt. The peer half is not: `_intercom-hosts.js:49` says `peers: "the agent list of the server API"`, and an agent is a configuration (build, plan), not a chat. To find the peer session you need `GET /api/session` or `/api/session/active`.

Two more facts the row omits:

- the page is titled "Experimental HttpApi surface" and its session routes are "Experimental session routes";
- the event list carries `session.idle`, and `/wait` waits for a session, so opencode offers more turn-token evidence than the row admits.

### 11.4 The state half is pi-only, and the protocol cannot close on opencode

`_peer.js:29` fixes `PI_SESSIONS = ~/.pi/agent/sessions`; `findPeer` reads only that root (`_peer.js:74-92`). `rule_tool_state peer=` reaches `peerScreen` directly (`tools/state/_state.js:112-113`), and the schema has no host or agent field (`tools/state/_register.js:7-10`).

The body orders step 2 to call `rule_tool_state peer=<peer-session>` and to stop when the name matches no session (`_bodies-sidecar.js:39-43`). On opencode the name can never match, so step 2 always ends with "no session carries that name" and step 3 never starts. This is the one place where the compatibility claim becomes a deterministic failure, not a gap.

### 11.5 The data opencode needs already exists, on disk and in the repository

- `transcripts/_registry.js:18-22` registers `pi`, `claude`, `codex` and `opencode`;
- `transcripts/_sessions.js:56-58` and `81-104` implement `opencodeSessions` over `~/.local/share/opencode/storage/message`;
- `~/.local/share/opencode/storage/session/<projectID>/<sessionID>.json` carries `title`, `directory`, `parentID`, `time.updated` and `permission`, which is the analog of pi's last `session_info.name`.

So a name-based peer lookup for opencode is feasible from disk, without the API. Two cautions a naive resolver would miss:

- subagent sessions carry `parentID`, so a match must exclude them or it can return a subordinate chat;
- opencode titles can be generated ("Analyze project structure (@explore. So the match is weaker than a user rename and must say which source it used.

The existing `listSessions` returns `{id, path, mtime, current}` and no title, so the refactor is a name resolver per adapter, not a one-line call. It is still a refactor of the same seam, not a new design.

### 11.6 The generated command does not carry the catalog

`_definitions-personas.js:44` calls `sidecarBody({ personas })` and passes no `hosts`, so `intercomSection(undefined)` prints "Every other harness:" with no names. `.cursor/commands/rule-sidecar.md:49` is the generated proof. The test passes the catalog (`_intercom.test.mjs:17`) and asserts that every silent host is named: it verifies a path the product does not run.

### 11.7 The fallback and the idle token

`OUTBOX` names `docs/sidecar/outbox.md` (`_intercom-hosts.js:10`), `docs/sidecar/` is absent, and no append or tail helper exists (WS5-T2 open). The body marks `docs/sidecar/` as the only writable area (`_bodies-sidecar.js:46-47`) and nothing creates or guards it.

`peerState` returns `working` or `unknown`, never `idle` (`_peer.js:109-140`). `ONE_AT_A_TIME` orders the sidecar to check that the peer is idle (`_bodies-sidecar.js:18-23`). Only Claude offers a notice; on pi and opencode the check cannot. So the sidecar either waits forever or breaks the rule it was given. opencode exposes `session.idle`, `/api/session/active` and `/wait`, so the missing token is a design choice, not a host limitation.

### 11.8 The plan cites the wrong records

`docs/plans/_intercom-sidecar.md:6` cites ADR 256 and line 23 cites ADR 257 as the record that "the channel table is a citation table, not a compatibility claim". In the log, 256 is the tokensave hook record and 257 is the ASCII rewriter record. The citation-table ADR is WS6-T1 and does not exist yet, so the decision the plan leans on has no record.

### 11.9 What this adds to the verdict

The existing verdict stays as written: yes for 2 to 4 agents, on pi, with a lead and a sidecar. This pass narrows it in one sentence: the design is compatible with a multi-harness orchestrator in shape, and it is implemented on one harness.

Three increments come before the five in section 9, because they decide whether the other four can run on any host but pi.

| #   | Increment                                                                                                                                                   | Why it is first                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 0a  | `findPeer(agent, name)` over `listSessions`, with a name resolver per adapter (pi: last `session_info`; opencode: session JSON `title`, subagents excluded) | without it, step 2 of the body cannot complete on any host but pi           |
| 0b  | One executable field in `CHANNELS` (`probe` or `send`) and a test that calls a fake adapter                                                                 | a table that cites a page proves a page, not a channel                      |
| 0c  | Pass `hosts` to `sidecarBody`, and create `docs/sidecar/` or move the outbox out of the repository                                                          | the fallback the command names must exist and must name the hosts it covers |

With 0a to 0c, the opencode row becomes actionable: `GET /api/session` for discovery, `session.idle` or `/wait` for the turn token, `POST /api/session/{id}/prompt` for the send. Without them, the row remains a correct description of an API the command cannot reach.

## 12. Daemon mode: what it gives intercom, and what it does not (2026-12-07)

### 12.1 What the daemon is today

Two daemons exist here and they are not the same process:

- the **guard daemon**: a Unix-socket service with a thin `--send` client (ADR 179, ADR 180), used by hooks;
- the **MCP daemon**: `rule-mcp daemon start|stop|status|logs|install|uninstall|enable|disable`, a launchd, systemd or Windows service that runs `serve --transport sse` (`packages/mcp/cli/daemon/_service-shared.js:19,65`; the detached process arm at `packages/mcp/cli/daemon/_process.js:71-75`).

What one MCP daemon shares (`packages/mcp/transport/sse/_sse-route.js:19-31`):

- one process, so one BM25 index, one tool cache and one decision cache;
- one bearer token, persisted in the state directory and reused across restarts (`packages/mcp/transport/_sse-auth.js`);
- one loopback endpoint, port 37999 by default (`packages/mcp/cli/paths/_runtime.js:15`);
- one registry of live sessions, capped at `MAX_SESSIONS = 256`.

What it does not share:

- the MCP `Server` object: every connection calls `createServer()` (`_sse-route.js:22`). That is right for protocol isolation, and it means no tool holds a handle on the other sessions;
- identity: `registry.add(id, { close })` (`_sse-route.js:25-31`) stores a close callback and nothing else. No client name, no project directory, no chat name.

### 12.2 Which harnesses can use it

`remoteModeAgents = new Set(["pi", "vscode"])` (`packages/mcp/cli/installers/_catalog.js:38`, comment "verified HTTP/SSE MCP configuration support"). `checkRemoteSupport` (`packages/mcp/cli/install/_agent-ops.js:27-37`) returns an error for every other host in daemon or docker. `--force` downgrades it to a warning that says stdio stays the supported choice. The setup screen states it (`packages/mcp/cli/setup/opentui/_items-depth.js:43-57`: "pi, vscode only").

So the honest answer to "a daemon with all coding agents" is this. The server can serve any client that speaks remote MCP, but the repository verifies two hosts and refuses the rest at install time. opencode is the interesting gap. Its writer already knows the remote shape (`packages/mcp/cli/installers/_writers-opencode.js:15`: `{ type: "remote", url, enabled }`), but it is not in the verified set. No test exercises it.

Two ways to close the gap:

- verify each host's remote config one at a time, opencode first because its writer already has the shape;
- add a stdio-to-daemon bridge for hosts that speak stdio only. The repository does not have one; the guard daemon's thin `--send` client (ADR 179) is a model, not an MCP client.

### 12.3 What the daemon fixes for intercom

| Need                    | Today                            | With a daemon                                                |
| ----------------------- | -------------------------------- | ------------------------------------------------------------ |
| shared caches and index | one set per stdio chat           | one set per process, already true                            |
| a team view             | `peer=` reads one pi file        | the registry holds every connection, but has no metadata yet |
| a turn token            | a file per repo, not written     | the process can hold a lease, with a TTL and a heartbeat     |
| send                    | a sentence the model executes    | the daemon can execute an adapter server-side                |
| fallback                | `docs/sidecar/outbox.md`, absent | a daemon inbox, read through a tool or a stream              |
| one writer              | stated, not enforced             | enforceable at the process that owns the queue               |

The daemon does not add the right-hand cells by itself. It gives them a place to live, which is what intercom lacks today.

### 12.4 What the daemon cannot fix

MCP is client-driven. The server answers requests and can send notifications on a session, but it has no primitive that injects a user turn into another client's chat. A notification is not a prompt: whether the client surfaces it and the model acts on it is host-specific.

So a daemon cannot be the transport for the verdict. It can be the ledger that says the verdict exists and who owes the next. And it can call a host API when that host exposes one. The send stays per host: pi's plugin, Claude's `SendMessage`, opencode's `POST /api/session/{id}/prompt`, Codex's SDK, and the inbox for everyone else.

Two defects make the current daemon unfit for a long-lived peer even as a ledger:

- **SSE sessions expire an hour after connecting.** `packages/mcp/transport/sse/_message-route.js:35-39` looks for `/message/<id>` in the. But the SDK sends the client to `/message?sessionId=<id>` (`@modelcontextprotocol/sdk`, `sse.js:68-70`), so `registry.touch` never runs. `lastSeen` keeps the connection time, and `reapIdle` closes the session after `DEFAULT_IDLE_MS = 3_600_000` (`packages/mcp/transport/session-registry/_constants.js`). A peer that waits more than an hour disappears from the registry while still connected. In stdio mode this cannot happen.
- **HTTP has the opposite problem.** `packages/mcp/transport/http/_mcp-route.js` deletes a session only on `transport.onclose` and has no. So a crashed client can leave an entry until restart. The two transports disagree about the lifetime of a session.

One more defect matters for the team view: client identity is process-global. `packages/mcp/server/_client-info.js:19-21` writes `_client`, and `packages/mcp/core/telemetry/recorder/_session.js:6-31` keeps one `_client` and one `_session` for the whole process. In a daemon the last tool call wins, so a team screen built on `clientInfo()` would attribute every session to whichever harness spoke last.

### 12.5 Is the daemon better for intercom?

Yes as a control plane, no as a transport. The precise statement:

- a daemon is the right home for the session registry, the turn lease, the adapter execution, the inbox, the timeouts and the retries;
- a daemon is not a way to make one chat talk to another, because MCP has no server-to-client prompt;
- therefore the design is two layers: a control plane (daemon) and a per-host data plane (adapter). Intercom today has neither.

The intuition behind the question is right, with one. a daemon turns intercom from per-chat prose into a service, but it does not remove the per-host send. It makes the send a place to implement instead of a sentence to interpret.

### 12.6 The adjustments, in order

| #   | Adjustment                                                                  | Why it is needed                                           | Evidence it is missing                             |
| --- | --------------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| 12a | Fix the SSE `touch` path, or run `/mcp` and keep `/sse` for pi and vscode   | a peer must not vanish after an hour                       | `_message-route.js`, SDK `sse.js`, `_constants.js` |
| 12b | A claim tool: `{ chat, role, projectDir, peer }`, stored per MCP session id | the registry has no identity                               | `_sse-route.js:25-31`                              |
| 12c | Per-session client identity instead of `_client`                            | the team view must not lie                                 | `_client-info.js`, `_session.js`                   |
| 12d | An adapter registry behind one send tool                                    | the send must be executable, not described                 | `CHANNELS` has no `send` function                  |
| 12e | A turn lease with TTL, heartbeat and crash recovery                         | `turn.json` is not written and cannot expire a dead holder | section 9, increment 1                             |
| 12f | `rule_tool_state team=` over registry plus ledger                           | one screen for N sessions                                  | section 9, increment 2                             |
| 12g | An inbox tool or stream, replacing the repo outbox                          | the fallback must not write in the client's tree           | `docs/sidecar/` absent; WS5-T2 open                |

The order matters: 12a and 12b make the daemon trustworthy, 12d makes it useful, 12e and 12f make it an orchestrator. Without 12a, a team of long-running peers loses sessions silently; without 12d, the daemon is a registry with no hands.

### 12.7 The verdict, with the daemon

The verdict in section 8 stands for pi with a lead and a sidecar. This pass adds one sentence: the daemon is the missing control plane for. And building it changes the problem from "which chat tool does this harness have" to "which adapters can the daemon execute".

That is a better problem. It is also a larger one, and it does not make the opencode row true by. The daemon still needs the opencode adapter, and the opencode session still needs a name the daemon can resolve. The daemon moves the work from the model to the server, which is the right direction, but it does not delete the work.

## 13. Third pass: Codex and orchestration invariants (2026-12-07)

This pass adds to sections 1 through 11. It preserves those sections as review history. Its acceptance verdict supersedes broad compatibility claims in sections 8 and 11.9. No runtime change or architecture decision is made here.

### 13.1 Evidence that changes the verdict

1. **Peer discovery is pi-only.** `PI_SESSIONS` fixes root. public schema has no harness or thread ID. Codex peer cannot be discovered through this path. Evidence: [Peer reader](../../packages/mcp/core/agents/_peer.js), [state handler](../../packages/mcp/tools/state/_state.js), [state schema](../../packages/mcp/tools/state/_register.js).

2. **Routing uses sender's harness.** instruction selects "channel your harness has." It does not resolve destination runtime. Codex coordinator and pi worker need route to pi, not Codex thread continuation. Evidence: [Sidecar body](../../packages/mcp/core/agents/commands/_bodies-sidecar.js), step 5.

3. **Persona state is shared by project.** `personaFile(cwd)` uses `projectKey(cwd)`. second session replaces first session's role. Repeating role in body does not isolate shared directive. Evidence: [Persona record](../../packages/mcp/core/directive/_session-persona.js), [directive injection](../../packages/mcp/core/directive/_directive.js).

4. **Pending calls are not correlated by ID.** Any `toolResult` sets one boolean to false. One result can hide another pending call. `unknown` is conservative, but it no longer reports unanswered call that function promises to detect. Evidence: [Peer state](../../packages/mcp/core/agents/_peer.js), `peerState`.

5. **Peer names are not scoped to requested project.** All pi project directories are scanned. newest matching name wins. `projectDir` does not constrain that lookup. verdict can target another project's peer. Evidence: [Peer reader](../../packages/mcp/core/agents/_peer.js), `sessionFiles` and `findPeer`; [state handler](../../packages/mcp/tools/state/_state.js), peer branch.

6. **Prompt and answer do not identify completed batch.** new user prompt leaves previous assistant text in `lastText`. screen can pair different turns. No batch ID or code revision binds verdict to reviewed tree. Evidence: [Session reader](../../packages/mcp/core/agents/_peer-session.js), [peer screen](../../packages/mcp/core/agents/_peer-message.js).

7. **fallback is instruction, not delivery mechanism.** `OUTBOX` names file. It supplies no recipient acknowledgment, duplicate handling, or runtime wake-up. missing peer stops step 2 before fallback send. Evidence: [Intercom section](../../packages/mcp/core/agents/_intercom.js), [channel table](../../packages/mcp/core/agents/_intercom-hosts.js).

earlier negative probes used temporary pi fixtures and isolated `RULE_MCP_HOME`. All four expected orchestration properties failed.

- **Two pending tool calls, result for only first.** Expected: State remains `working`. Actual: `unknown`.

- **Same peer name in projects `A` and `B`; `B` is newer; request project `A`.** Expected: Select `A` or reject ambiguity. Actual: Selected `B`.

- **New user request follows earlier assistant verdict.** Expected: Do not present earlier verdict as new request's answer. Actual: `lastRole=user`, new prompt, old `lastText`.

- **Peer selects `backend`, sidecar selects `security` in same project.** Expected: Roles remain separate. Actual: Shared role becomes `security`.

These are probes against desired orchestration contract, not four failures of existing test suite. In particular, third probe exposes missing batch correlation; `readSession` does document that it returns last assistant text.

temporary reproducer on this machine is `/private/tmp/rule-intercom-audit.test.mjs`, run with `node --import ./scripts/alias-hook.mjs --test /private/tmp/rule-intercom-audit.test.mjs`. It is not committed regression suite. table and source references remain after that temporary file is removed.

### 13.2 What the Codex evidence establishes

The [Codex SDK documentation](https://learn.chatgpt.com/docs/codex-sdk) establishes local thread continuation with `resumeThread(id).run(prompt)`. It does not, by itself, establish delivery to same live UI session, discovery by title, or exclusive execution. table's `the thread list of the SDK` is not implemented discovery operation. Python SDK also documents `ExternalMessage` for content from another agent, with lower priority than user and developer instructions.

[Codex app-server](https://learn.chatgpt.com/docs/app-server) supplies more relevant controls: `thread/list`, `thread/read`, runtime status, `turn/start`, `turn/steer`, and `turn/interrupt`. Steering needs `expectedTurnId` to match active turn. These methods were also found in JSON Schema generated by installed `codex-cli 0.173.0`, using `codex app-server generate-json-schema --out /private/tmp/rule-intercom-codex-schema`.

This is feasibility evidence. There is no rule-mcp adapter using these controls. future adapter must prove attachment to instance that owns intended peer. Resuming stored history in another process is not enough proof.

Two cases need separate acceptance tests:

- Workers started and owned by orchestrator: it knows runtime endpoint, thread ID, permissions, and lifecycle.
- Chats already opened by person: attaching, observing status, and delivering input depend on what that runtime exposes. Support cannot be inferred from ability to start new worker.

## 14. One daemon for many harnesses

### 14.1 What exists today

One resident rule-mcp service is technically feasible and partly implemented. That does not make every catalog host verified daemon client.

- **Resident process.** normal service command starts `serve --transport sse`. Evidence: [Daemon process](../../packages/mcp/cli/daemon/_process.js), [service entrypoint](../../packages/mcp/cli/daemon/_service-shared.js), platform service adapters under `cli/daemon/`.

- **Streamable HTTP.** `serve --transport http` exposes `/mcp`, separately from legacy SSE startup path. Evidence: [Serve command](../../packages/mcp/cli/commands/_help.js), [HTTP start](../../packages/mcp/transport/http/_start.js), [MCP route](../../packages/mcp/transport/http/_mcp-route.js).

- **Multiple connections.** Each connection gets its own MCP Server and transport in one Node process. Those connections are not agent conversations. Evidence: [HTTP session map](../../packages/mcp/transport/http/_state.js), [SSE connection handler](../../packages/mcp/transport/sse/_sse-route.js).

- **Connection bounds.** This is protective cap, not evidence that 256 coding agents can run safely. Evidence: HTTP and SSE `MAX_SESSIONS = 256`.

- **Installer support.** `remoteModeAgents` contains only `pi` and `vscode`. Other hosts are refused by default. Evidence: [Catalog](../../packages/mcp/cli/installers/_catalog.js), [remote support gate](../../packages/mcp/cli/install/_agent-ops.js).

- **Codex installer.** It writes `command` and `args`; it does not consume `mode`. Forcing remote support gate does not turn this writer into HTTP configuration writer. Evidence: [CLI installers](../../packages/mcp/cli/installers/_agents-cli.js), `installCodex`.

- **Generated endpoint.** Daemon config always names `/sse`. Even HTTP serve branch prints snippet built through that helper, so snippet can name wrong endpoint. Evidence: [Command configuration](../../packages/mcp/cli/installers/_env-command.js), [serve command](../../packages/mcp/cli/commands/_help.js).

- **Authentication.** bearer token and loopback binding exist. shared token does not establish per-peer identity or project authorization. Evidence: [HTTP request handler](../../packages/mcp/transport/http/_handler.js), [SSE auth](../../packages/mcp/transport/_sse-auth.js), [bind default](../../packages/mcp/cli/paths/_runtime.js).

- **Guard service.** This is separate Unix-socket process for guard requests. It is not resident MCP service or intercom broker. Evidence: [Guard daemon](../../packages/mcp/cli/guard/_daemon.js).

The [MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) defines Streamable HTTP for independent process serving multiple clients. It replaces legacy HTTP+SSE. Transport sessions and server notifications are protocol mechanisms; they do not supply coding agent's conversation identity or execution policy.

### 14.2 How far "all harnesses" can go

Connection support and orchestration support must be measured separately.

- **Native Streamable HTTP MCP.** Direct `/mcp` connection, after installer and authentication test for that host/version. Still needs runtime identity and verified input/event adapter.

- **Legacy SSE MCP.** Existing `/sse` path while that transport is retained. Same orchestration requirements.

- **MCP through stdio only.** small stdio-to-daemon proxy is possible extension; it is not implemented here. Proxy must preserve request IDs, cancellations, notifications, and separate client sessions.

- **No usable MCP integration.** No direct connection established by this design. documented host extension/API or manual fallback is needed.

- **Agent runs on another machine or in hosted sandbox.** Needs reachable authenticated endpoint. That agent's `127.0.0.1` is not this machine. local configuration alone does not establish access.

Codex already documents Streamable HTTP with `url`, `bearer_token_env_var`, and HTTP headers in its [MCP configuration](https://learn.chatgpt.com/docs/extend/mcp). This is mismatch between current host capability and repository's installer coverage, not evidence that Codex fundamentally needs stdio.

successful MCP connection does not prove that harness injects unsolicited notifications into its model context or starts turn while idle. Each adapter must prove that behavior or report it unsupported.

### 14.3 Why the daemon helps intercom

resident coordinator can serialize claims, keep live registrations, track acknowledgments, and listen for host events across client calls. Each client can see same coordination state. This is better foundation than independent models following prose rule about whose turn it is.

daemon is appropriate place for deterministic coordination. coding harness still owns model loop, tool execution, approvals, and sandbox. MCP service does not become agent because it stays running.

Proposed components appear in diagram below. coordinator and proxy do not exist yet.

```mermaid
flowchart LR
  H["HTTP-capable MCP client"] <--> D["rule-mcp daemon"]
  S["stdio-only MCP client"] <--> P["stdio proxy (proposed)"]
  P <--> D
  D <--> C["Intercom coordinator (proposed)"]
  C <--> A["Destination harness adapter (proposed)"]
  A <--> R["Peer agent runtime"]
```

The two interfaces have different jobs: clients call rule-mcp through MCP; the coordinator delivers to the destination runtime through its verified adapter. A message accepted by the coordinator, delivered to a runtime, and completed by an agent are three different states.

daemon is useful, but not mandatory for basic coordination: processes could coordinate through atomic files or another shared service. resident process makes live discovery and event handling easier. Process residency alone does not provide those features.

### 14.4 Isolation must come before wider rollout

network connection layer already separates MCP transports. Several application paths still use process-wide or project-wide state.

- [Server dispatch](../../packages/mcp/server/index.js) calls `callTool(name, arguments)` without passing connection identity or request context.
- [Client telemetry](../../packages/mcp/server/_client-info.js) writes [module-global client/session state](../../packages/mcp/core/telemetry/recorder/_session.js). Concurrent requests can replace that attribution across asynchronous work. This is source-level risk, not reproduced end-to-end telemetry failure in this pass.
- [Resume processing](../../packages/mcp/tools/router/call/_pipeline.js) uses `process.cwd()`. [Tokensave client defaults](../../packages/mcp/core/tokensave/_client.js) do too. user service has one working directory; it cannot represent every connected project's root.
- [Persona persistence](../../packages/mcp/core/directive/_session-persona.js) is keyed by project, not peer. overwrite was reproduced in section 13.1.
- [Activity tracking](../../packages/mcp/core/session/_activity.js) records last rule-mcp tool call process-wide. It is not evidence that coding agent is idle.

Before multiple projects share one coordinator, calls need explicit, validated project and peer context. Session identity must remain stable across transport reconnect. Project-sensitive state and cache dependencies need scope audit. Do not repair this with `process.chdir()`: changing one process-wide directory cannot isolate concurrent requests.

current network session maps live in memory. HTTP transport is constructed without application event store; SSE registry and HTTP map are not durable intercom ledger. crash clears them. Proposed message IDs, acknowledgments, and claim ownership so need restart semantics. stale owner must not retain write authority after reassignment.

### 14.5 Proposed order of work

These are recommendations, not new APIs, dependencies, or approved implementation plan.

1. Make daemon configuration correct per host and transport. Start with tested Codex HTTP writer, matching service endpoint, bearer handling, and reconnect behavior. Keep remote support matrix tied to exercised versions. Do not use `--force` as compatibility evidence.
2. Carry project, harness instance, and peer identity through dispatch. Separate persona and request attribution. Reject ambiguous names and unknown project context.
3. Add deterministic coordination state for one peer pair: registration, message ID, batch/revision correlation, acknowledgment, and atomic ownership of review/write perimeter. Define behavior for `unknown`, timeouts, duplicates, and restart.
4. Implement destination adapters and report capabilities separately: discover, observe, deliver, wake, steer, interrupt. transcript reader proves only observation. idle notice is observation, not exclusive claim.
5. Exercise two different harnesses in both directions. Add assignment and team screen only after this path works.

Idle means no active work; ownership means permission to perform next protected operation. Keep those concepts separate. role-based path limit also needs host enforcement or isolated worktrees; daemon cannot stop direct shell/file writes by publishing rule.

### 14.6 Acceptance that would justify the claim

- Two real harnesses connect to same service; one is Codex. Both coordinator/worker directions complete.
- Closing one MCP connection does not end other. Reconnect preserves logical peer binding.
- Same-name peers in different projects cannot be confused. Roles remain separate in same project.
- verdict names its batch and reviewed code revision. changed tree invalidates that verdict.
- Two pending tools, queued user message, partial transcript, and dead process never grant false exclusive turn.
- Delivery confirmation is distinguished from task completion. Duplicate delivery does not repeat protected action.
- daemon restart and worker crash have tested recovery behavior. Expired ownership cannot authorize another write.
- No-harness-adapter cases return explicit unsupported/manual result. No test equates valid URL or connected MCP transport with working intercom.

For now, supported conclusion is narrower: shared MCP service works at transport layer; daemon-based intercom coordinator is feasible and would centralize missing guarantees. Universal harness support and safe orchestration remain unproved.

## 15. Verification for the added daemon analysis

repository already had changes to this analysis, `pnpm-lock.yaml`, and `skills/rule/SKILL.md`. This addition preserves those edits. Only this Markdown file is changed by this task.

preceding pass recorded 23 passing intercom/peer/state/persona tests, passing `pnpm test`, and passing guardrails on seven source files. Those results do not prove cross-harness delivery. Its four negative probes remain evidence in section 13.1.

This pass executed:

```bash
node --import ./scripts/alias-hook.mjs --test packages/mcp/transport/http/__tests__/_handler.test.mjs packages/mcp/transport/sse/__tests__/_handler.test.mjs packages/mcp/core/session/__tests__/_session-registry.test.mjs packages/mcp/core/session/__tests__/_daemon.test.mjs packages/mcp/cli/install/__tests__/_agent-ops-remote.test.mjs
```

Result: 36 pass, 0 fail after an approved run outside the sandbox. The initial sandbox run failed with `listen EPERM: operation not permitted 127.0.0.1`; that failure was an environment restriction, not a transport verdict.

more temporary probe, `/private/tmp/rule-intercom-daemon-audit.test.mjs`, ran with `node --import ./scripts/alias-hook.mjs --test /private/tmp/rule-intercom-daemon-audit.test.mjs`: 1 pass, 0 fail. It initialized two synthetic MCP clients concurrently against one ephemeral HTTP server. It checked distinct session IDs and two active transports. After deleting one session, it received `tools/list` through surviving session, then deleted second. It sent no model prompt and exercised no live coding-agent UI.

No installed agent configuration or persistent daemon service was changed. No end-to-end intercom exchange between real harnesses was executed. No dedicated typecheck script is declared in root `package.json`.

After this addition, `pnpm test` and `git diff --check` passed. The new sections passed all 67 Markdown guardrails.

Pre-edit content already failed `ai-plain-sentence-length` and `ai-repeated-opener`. A check against that content reproduced both failures. Earlier sections are preserved; their style failures remain outside this additive review.

## 16. Codex CLI integration with the selected ledger design (2026-12-07)

Review scope covers added daemon analysis and both plans registered in commits `d7131aa2` and `15511e1d`. Adapter implementation and live worker runs remain open.

### 16.1 Review of the revised plans

The [adapters plan](../plans/_intercom-adapters.md) and [team plan](../plans/_intercom-team.md) now separate observation, delivery, wake-up, assignment, and integration. Their first-host sequence is coherent. Their pending tasks are requirements, not implemented guarantees.

Several qualifications matter for Codex:

- Files remain selected ledger. daemon proposal in section 12.7 does not replace that choice. Ordinary Codex CLI can participate through hooks.
- native CLI nudge is now documented. earlier SDK-only Codex row is incomplete. `codex queue` provides concrete candidate for destination adapter.
- Notify-on-idle and wake-up differ. Claude's notice observes state transition. Codex's resume try may start work. Report those capabilities separately.
- Transport identity, native session identity, and team membership differ. MCP client name cannot select peer's host reliably in shared daemon.
- precreated Claude session ID does not imply caller-selected Codex ID. Reserve membership first, then bind Codex's native ID before any worker write.
- Per-session file ownership does not serialize all writers. Assignment changes, duplicate hook executions, and reassignment need atomic operations and explicit acknowledgment.
- Worktrees isolate edits. They do not prove that stale worker stopped. Shared-tree mode still needs proven perimeter and reassignment fence.
- `Stop` event may lead to continuation. Do not publish exclusive idle turn before deciding whether another turn will follow.
- owner selected human prompt for perimeter violations. Codex's current guard encoding blocks instead. That policy gap remains visible.

Evidence for the last point: [hook encoding](../../packages/mcp/cli/guard/_encode.js) translates Codex `ask` to `decision: block`. [Codex hook installation](../../packages/mcp/cli/install/_hook-writers.js) already handles four events. It does not install intercom's completion or interruption events.

Recorded owner decisions remain unchanged. Codex extension follows first-host acceptance. No daemon, wake-up, or shared-tree perimeter policy is selected here.

### 16.2 Base path: hooks pull the shared ledger

native [Codex hooks contract](https://learn.chatgpt.com/docs/hooks) supplies `session_id`, `cwd`, and turn-scoped `turn_id`. Non-managed hooks need review through `/hooks`.

Example output for `UserPromptSubmit` follows.

```json
{
  "hookSpecificOutput": {
    "hookEventName": "UserPromptSubmit",
    "additionalContext": "Intercom has pending items. Read this session's ledger through the approved team workflow."
  }
}
```

Example continuation output for `Stop` follows.

```json
{
  "decision": "block",
  "reason": "Intercom has a pending item. Read the ledger and acknowledge its ID before continuing."
}
```

Use second output only for registered member with eligible pending item and clear continuation guard. Check `stop_hook_active`. Empty work returns pass-through output. competing `continue: false` takes precedence. stopped process cannot execute another hook.

These are hook output examples, not installed handlers. Neither JSON object creates rule-mcp adapter.

hook context has developer priority. Prefer bounded ledger pointer over copying arbitrary peer text into that context. Fetch peer content through approved tool workflow. Treat worker evidence as evidence, not as permission to change worker's assignment.

implementation must store observation and acknowledgment separately. If process fails between injection and acknowledgment, replay same item ID. Do not claim exactly-once execution from file flag.

For already idle worker, base path remains pending until another event runs. This preserves team's selected pull-only behavior.

### 16.3 Native delivery candidate: queue a ledger nudge

[Codex's CLI command reference](https://learn.chatgpt.com/docs/developer-commands#codex-queue) documents `codex queue`. It accepts session UUID or exact name and sends text only. `--resume` also tries activation through running Codex daemon or selected remote server. Activation failure can produce warning with exit status zero.

For these unexecuted examples, `INTERCOM_CODEX_THREAD` is shell variable containing validated native UUID. It is not new product setting.

```bash
codex queue --thread "$INTERCOM_CODEX_THREAD" --message "Intercom ledger changed; read pending items for this session."
```

Use UUID after project-scoped resolution. Do not use generated title or `--last` as address. text is nudge; ledger retains assignment and verdict.

Optional activation, when that policy is selected:

```bash
codex queue --thread "$INTERCOM_CODEX_THREAD" --message "Intercom ledger changed; read pending items for this session." --resume
```

Record queued, activation attempted, and worker acknowledged as separate outcomes. Exit status zero is not proof that worker resumed or read item. missing acknowledgment remains pending.

server-side adapter can eventually execute this native CLI command for Codex destination. That would not depend on sender being Codex. current repository has no such adapter. Its implementation can use fake subprocesses without sending messages to live sessions.

Native destination delivery does not need the optional Claude inbox-socket spike. Base cross-host delivery remains unsupported until the destination adapter is implemented and exercised.

### 16.4 Native spawn and session binding

installed `codex-cli 0.173.0` exposes `exec`, `--json`, `--cd`, and `--worktree`. The [CLI reference](https://learn.chatgpt.com/docs/cli/reference#codex-exec) documents non-interactive execution and local managed worktrees.

unexecuted worker example is:

```bash
codex exec -C /absolute/path/to/repo --worktree --sandbox workspace-write --json "Join the assigned intercom team before editing files."
```

Here, `workspace-write` represents explicit roster choice. spawner must use owner's chosen policy. It must not add trust bypasses or copy Claude's `--bg`, `--name`, or `--session-id`.

Worker example starts a bounded process. Record its exit. Later assignments need a new run or verified activation.

Reserve member with bootstrap token before spawn. Bind native ID from pinned startup event or `SessionStart` payload. Until that binding succeeds, worker has no executable assignment. registration timeout leaves visible pending member.

fresh reviewer starts new session. Resuming author's session does not satisfy selected independent-review policy. Do not combine new-worktree example with `resume`; that combination is not supported.

### 16.5 Optional richer control and shared MCP transport

Richer runtime control comes from the [Codex app-server interface](https://learn.chatgpt.com/docs/app-server). It offers project-filtered discovery, live status, turn events, and input control. Thread listing defaults can omit `exec` workers. The adapter must test source filters, pagination, and worktree directories.

Use shared, identified runtime endpoint for live control. second process reading saved history is not proof of attachment. Runtime `notLoaded` is not `idle`. Normal ledger work should queue; steering active turn remains separate capability.

Two daemons have different roles here: rule-mcp serves tools and coordination; Codex app-server owns Codex execution. Starting rule-mcp does not start a Codex runtime.

HTTP MCP configuration is [documented for Codex](https://learn.chatgpt.com/docs/extend/mcp). These unexecuted commands illustrate transport setup only:

```bash
rule-mcp serve --transport http --port 38000
codex mcp add rule_mcp --url http://127.0.0.1:38000/mcp --bearer-token-env-var RULE_MCP_SSE_TOKEN
```

Use separate terminals and free port. owner supplies same bearer value to service and Codex process. Use explicit `/mcp` URL; current printed snippet can still name `/sse`.

Optional transport setup does not implement ledger handlers, session binding, or native delivery. existing stdio installation remains enough for developing selected file-ledger path.

### 16.6 Execution gates added to the plans

[Adapters WS9](../plans/_intercom-adapters.md#ws9-codex-cli-extension-after-first-host-acceptance) defines destination contract and native fixtures. [Team WS10](../plans/_intercom-team.md#ws10-codex-cli-portability-gates) covers membership, pull, acknowledgment, spawn, and policy compatibility.

Keep these tests distinct:

- Fake host tests validate command arguments, output parsing, and duplicate handling.
- Native hook fixtures validate installed-version payloads and output contracts.
- Live acceptance validates one Codex worker and lead on another harness, then reverses roles.
- optional activation test proves wake-up separately from ordinary delivery.
- shared-tree test must prove selected human-confirmation behavior before that mode is advertised.

Verification ran native help commands and existing hook/encoding/plan-shape tests: 29 pass, 0 fail. `pnpm test` and `git diff --check` passed.

Both updated adapter/team plans passed all 67 Markdown guardrails. Their shapes and the legacy sidecar shape passed the development-plan scanner.

New analysis content passed all 67 guardrails. Full analysis, legacy sidecar, and plan index retain pre-existing style failures. These are not new compatibility failures.

No `codex queue` message was sent. No model turn was started. Support remains a documented integration path until the acceptance gates pass.

## 17. OpenCode CLI integration with the selected ledger design (2026-12-07)

This pass reviews sections 13 through 16 and the two plans they added, then maps the Codex CLI paradigm to OpenCode CLI. Evidence comes from OpenCode CLI 2.4.5 installed on this machine, its `--help` output, its OpenAPI document, and one read-only probe of the local API. No prompt was sent and no turn was started.

### 17.1 Review of the Codex pass

The Codex pass holds against its sources. Checked on 2026-12-07:

- `codex queue --thread <SESSION_ID> --message <TEXT>` is Stable, accepts a UUID or an exact. Sends text only, and `--resume` tries activation with a warning and exit 0 on failure ([Codex developer commands](https://learn.chatgpt.com/docs/developer-commands)).
- `codex exec --worktree` is documented and cannot combine with `resume`, `review`, `--ephemeral` or `--ignore-user-config` ([Codex CLI reference](https://learn.chatgpt.com/docs/cli/reference)).
- `UserPromptSubmit` returns `additionalContext`; `Stop` returns `{"decision":"block","reason":...}` and creates a continuation prompt; `stop_hook_active` is the loop guard; `Interrupt` exists with a one-second default ([Codex hooks](https://learn.chatgpt.com/docs/hooks)).
- `codex mcp add <name> --url <URL> --bearer-token-env-var <ENV_VAR>` exists and is valid only for streamable HTTP servers.

Two claims about this repository are correct and worth fixing before any daemon claim:

- `installCodex` calls `commandConfig(entrypoint, { global })` without `mode`, so it always writes `command` and `args` and never an HTTP config (`packages/mcp/cli/installers/_agents-cli.js:41-50`).
- `serve --transport http` prints a snippet built with `mode: "daemon"`, and that helper always names `/sse` (`packages/mcp/cli/commands/_help.js:76-93`, `packages/mcp/cli/installers/_env-command.js:17-23`). The log line names `/mcp`, the snippet does not.

Two corrections to the record:

- Section 16 is a documented path, not an adapter. The plan says so; the channel row in `packages/mcp/core/agents/_intercom-hosts.js` still names `@openai/codex-sdk` and "the thread list of the SDK", which WS9-T8 must replace.
- The new prose is compressed to the point of breaking grammar in places ("public schema has no harness", "table's ... is not implemented discovery operation"). The content is usable; a style pass is owed before merge.

The two plans are coherent with the paradigm. WS9 and WS10 separate identity, delivery, activation and acknowledgment, and neither selects a daemon, cross-host wake-up or a shared-tree perimeter. Their tasks are requirements, not guarantees: no Codex box is checked by the documentation, and the acceptance lines say so.

### 17.2 The paradigm, mapped one capability at a time

The Codex pass separates five things that a chat product tends to blur: discovery, observation, delivery, activation and acknowledgment. OpenCode exposes the same five, with different names.

| Capability | Codex evidence                                          | OpenCode equivalent                                                                                                                         |
| ---------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| discover   | app-server `thread/list`; session UUID or exact name    | `GET /api/session` with `directory`, `project`, `search`, `parentID`; or `opencode session list --format json` (top-level, current project) |
| observe    | app-server runtime status; `Stop` and `Interrupt` hooks | `GET /api/session/active`; `GET /api/session/{id}` with `time.busy`, `time.idle`, `outcome`; `session.idle` event; `Session.Message.Idle`   |
| deliver    | `codex queue --thread --message`                        | `POST /api/session/{id}/prompt` with `id`, `text`, `delivery: "queue"`, `resume: false`                                                     |
| activate   | `codex queue --resume`                                  | the same prompt with `resume: true`; `delivery: "steer"` is the stronger form                                                               |
| spawn      | `codex exec -C <dir> --worktree`                        | `POST /api/session` with a caller-chosen `id`; or `opencode run --session <id> --worktree`                                                  |
| identity   | native session UUID                                     | caller-chosen `id` at create; `opencode --session <id>`                                                                                     |
| interrupt  | app-server `turn/interrupt`                             | `POST /api/session/{id}/interrupt`                                                                                                          |
| permission | app-server and sandbox policy                           | `GET` and `POST /api/session/{id}/permission`, reply `once`, `always` or `reject`                                                           |

OpenCode's advantage is at identity and delivery: the caller chooses the session id when creating it, and the prompt carries an idempotency key. Codex assigns the id and queues text without a key.

### 17.3 What OpenCode exposes natively

CLI 2.4.5, from `--help`:

- `opencode --session, -s <id>` continues that session, "or creates it if it does not exist".
- `opencode run --session <id> --title <t> --agent <a> --worktree [=name] --format json --archived "<prompt>"` runs one turn without the TUI.
- `opencode session list --format json -n <count>` lists top-level sessions in the current project, newest first.
- `opencode serve --port <n> --hostname <host>` starts a private API server; the shared background service is the default.
- `opencode api <operation | method path> --data --param --header` calls the running server without a custom HTTP client.
- `opencode mcp add <name> --url <url> --header key=value [--global]` registers a remote MCP server.
- `opencode acp` starts an Agent Client Protocol server.

API, from `https://opencode.ai/docs/openapi.json`:

- `GET /api/session` accepts `limit`, `order`, `search`, `parentID`, `archived`, `directory`, `project`, `subpath` and `cursor`, and returns `SessionsResponse`.
- `POST /api/session` accepts a caller-chosen `id`, plus `parentID`, `title`, `agent`, `model`, `location`, `metadata` and `permissions`. The same `id` returns the existing session, so the call is retry-safe.
- `GET /api/session/active` returns a map of session id to status; `GET /api/session/{id}` returns `Session.Info`.
- `Session.Info` carries `title`, `parentID`, `metadata`, `location`, `outcome`, and `time.busy` and `time.idle`. `SessionStatus` is `idle`, `retry` or `busy`.
- `POST /api/session/{id}/prompt` accepts `id`, `text`, `files`, `agents`, `skills`, `metadata`, `delivery` and `resume`. The `id` is an idempotency key: the same id returns the original item, and reusing it in another session fails with 409.
- `Session.Inbox.Delivery` is `steer` or `queue`: steer delivers before the next model call even. Queue waits for the current work and delivers one item at a time. Sending defaults to steer.
- `resume: false` adds the message to the inbox without starting the agent; it is delivered the next time the session runs.
- `GET /api/session/{id}/inbox` lists pending items; `PATCH` changes delivery; `DELETE` cancels.
- `POST /api/experimental/session/{id}/wait` waits for the session; `POST /api/session/{id}/interrupt` stops it; `POST /api/session/{id}/move` changes its directory.
- `GET /api/session/{id}/permission` lists requests; the reply is `once`, `always` or `reject`.
- `GET /api/event` is a server-sent event stream filtered by `types`, and the event list includes `session.idle`, `session.execution.*`, `session.inbox.*` and `session.tool.*`.

One read-only probe on this machine, with the shared background service already running:

```bash
opencode api GET /api/session --param limit=1
opencode api GET /api/session/active
```

The first returned a `SessionsResponse` whose row carried `title`, `location.directory`, `time.busy`, `time.idle` and `outcome`. The second returned `{"data":{"<session-id>":{"type":"running"}}}`. Both calls succeeded on loopback without a token; the OpenAPI document still declares 401 for the same. And pairing is the documented path for a remote client. The on-disk fallback is the session JSON at `~/.local/share/opencode/storage/session/<projectID>/<sessionID>.json`, which carries `title`, `directory`, `parentID` and `time.updated`.

### 17.4 The recipe on the selected ledger

The ledger stays the source of truth. OpenCode is the destination runtime. Each step names the primitive, and each step can be exercised against a fake server.

1. **Resolve the peer.** `opencode session list --format json` for the current project, or `GET /api/session?directory=<abs>&search=<title>`. Match on `metadata.intercom.chat` when the claim wrote it, else on an exact `title`. Reject two matches. Exclude any row with `parentID`, which is a subagent, not a peer.
2. **Claim before work.** `POST /api/session` with a caller-chosen `id`, `title`, `location` and `metadata: { "intercom": { "chat": "...", "role": "...", "peer": "..." } }`. The call is retry-safe, so a crash between intent and create does not fork a second session.
3. **Enqueue the nudge.** `POST /api/session/<id>/prompt` with `{ "id": "<item-id>", "text": "<ledger changed; read item>", "delivery": "queue", "resume": false }`. This writes to the inbox and starts nothing. A retry with the same `id` returns the original item; a reuse in another session is 409.
4. **Observe.** `GET /api/session/active` for running sessions, `GET /api/session/<id>` for `time.busy` and `time.idle`, `GET /api/event?types=session.idle,session.inbox.*` for transitions, and `GET /api/session/<id>/inbox` for pending items. Report `working`, `idle` or `unknown`, with the proof that produced it. An idle session is not permission to write.
5. **Acknowledge.** There is no ack endpoint. Correlate the prompt `id` with the user message and the `Session.Message.Idle` row, whose `outcome` is `succeeded`, `failed` or `interrupted`. The states are enqueued, delivered, completed, and the last two are not the same. A crash between enqueue and delivery replays the same item id.
6. **Activate, only when the policy allows it.** `resume: true` starts an idle session; `delivery: "steer"` interrupts the current model call. Both are separate capabilities and neither is the default. A 200 means accepted, not completed; `/wait` or the `session.idle` event is the proof of completion.
7. **Spawn.** `POST /api/session` with the roster's `id`, `title`, `agent` and `location`, then a prompt with `resume: true`. The CLI form is `opencode run --session <id> --title <t> --agent <a> --worktree --format json "<prompt>"`. Because the caller chooses the id, membership is reserved before the worker starts, which Codex cannot do with a native-assigned id.
8. **Interrupt.** `POST /api/session/<id>/interrupt` is the stop primitive the team plan lists as out of scope today.
9. **Permissions.** Read `GET /api/session/<id>/permission`; reply `once`, `always` or `reject`. An orchestrator surfaces the request; it never approves it. `--auto` is an owner policy, not an adapter default.

Unexecuted examples, with placeholders that are shell variables rather than product settings:

```bash
# Discovery and observation (read only).
opencode session list --format json -n 50
opencode api GET /api/session/active

# Claim a peer session with a caller-chosen id.
opencode api POST /api/session --data '{"id":"ses_intercom_peer","title":"Intercom peer","location":{"directory":"/abs/project"},"metadata":{"intercom":{"role":"backend"}}}'

# Enqueue a nudge without starting the agent.
opencode api POST /api/session/ses_intercom_peer/prompt --data '{"id":"itm_0001","text":"Ledger changed; read item itm_0001.","delivery":"queue","resume":false}'

# Activate only when policy allows.
opencode api POST /api/session/ses_intercom_peer/prompt --data '{"id":"itm_0002","text":"Run the gate.","resume":true}'
```

### 17.5 Two topologies, and which one delivers

- **OpenCode as a client of rule-mcp.** `opencode mcp add rule-mcp --url http://127.0.0.1:37999/mcp --header Authorization=Bearer<token>`. This needs the Streamable HTTP endpoint, the daemon fixes of sections 12.6 and 14.5, and `opencode` added to `remoteModeAgents` only after an installer test. It gives shared tools, not delivery.
- **rule-mcp as a client of OpenCode.** The adapter calls the local API. This works whether or not OpenCode is connected to. And it is the path that actually delivers a verdict, observes a turn and interrupts work. The shared background service is the default; `opencode serve` gives a private one and `--server` targets a specific URL.
- **Both.** The MCP connection gives the peer the same tools. The API adapter gives the orchestrator the send and the observation. A design that has only the first is a connected chat, not an orchestrator.

Starting rule-mcp does not start OpenCode, and starting OpenCode does not start rule-mcp. The two daemons have different jobs.

### 17.6 Guards and failure modes

- **Ambiguous names.** Titles are generated and renamed (`session.renamed`). Prefer the claim marker in `metadata`; fall back to an exact title; reject two matches.
- **Subagents.** `parentID` non-null marks a child session. Exclude it from discovery. `opencode session list` already lists top-level sessions only.
- **Project scope.** Filter on `directory` or `projectID`. A session can move (`POST /api/session/{id}/move`), so re-resolve after a move and after a worktree switch.
- **Idempotency scope.** Reuse an id only for the same session and the same kind of item. The API returns 409 otherwise.
- **Queue versus steer.** Steer can cut into work. Default to `queue`; use `steer` only for a declared interruption policy.
- **Accepted versus completed.** A 200, a `/wait` return and a `session.idle` event are three different proofs. None of them is an acknowledgment by the worker.
- **Permissions.** A queued prompt can stop at a permission request and stay pending. The orchestrator reports it; a person or the owner's policy replies.
- **Experimental surface.** `/api/experimental/session/{id}/wait` and the API as a whole are labeled experimental. Pin the version the adapter was tested against (2.4.5 here).
- **Auth and binding.** The local API answered on loopback without a token, and 401 is declared for the same routes. Keep it on loopback; use pairing for a remote client; do not expose the port.
- **Two backgrounds.** The OpenCode service owns sessions, permissions and tool execution. The rule-mcp daemon owns the ledger. A crash of one must not be read as the state of the other.

### 17.7 What to implement, and the gates

- One adapter module under `packages/mcp/core/agents/peers/` with `discover`, `observe`, `deliver`, `wake`, `steer` and `interrupt`, each returning `{ ok, proof }` or an explicit `unsupported`.
- A fake HTTP server in the test file, so the contract runs without a live. Discovery by directory and title, ambiguity, subagent exclusion, idempotent enqueue, 409 reuse, queue versus steer, idle versus working, interrupt.
- A name resolver per agent over the existing session layer: pi reads the last `session_info`; OpenCode reads `metadata.intercom.chat` or `title`, with `parentID` excluded.
- A capability row for OpenCode: discover yes (API and storage), observe yes (`active`, `time`, events), deliver yes (prompt and inbox). Wake yes (`resume` and `steer`), spawn yes (create and `run`), interrupt yes, auth loopback with no token.
- The channel row in `_intercom-hosts.js` updated only after the conformance suite passes: `peers: "GET /api/session, or opencode session list"`, `send: "POST /api/session/{id}/prompt"`, note "experimental API; queue with resume=false, activation with resume=true or steer".
- One real OpenCode pair in both directions, with the other host as lead and then. And the changed paths recorded so a verdict can be invalidated.

### 17.8 Verdict

OpenCode is the strongest first destination adapter after pi and Claude. It has the full quartet the Codex pass asks for: caller-chosen identity, idempotent enqueue, explicit idle and outcome, and interrupt. The Codex paradigm transfers almost one to one, with one. `codex queue --resume` splits into OpenCode's `resume` and `delivery`, and the inbox is native rather than inferred.

It does not make the daemon unnecessary. The daemon remains the control plane that serializes claims and holds the ledger; the OpenCode API is the data plane that reaches one runtime. The two claims that stay unproved are the same: a connected MCP transport is not orchestration, and an idle session is not permission. The adapter is where those claims become tests.

## 18. PiCodingAgent and pi-intercom under the selected ledger design (2026-12-07)

This pass reviews section 17 and the plan changes it introduced. It then maps the same paradigm onto pi, the host the ledger runs on today. Evidence comes from the installed `@pixu1980/pi-intercom` 0.1.0 and its source in `pi-coding-agent-extensions/packages/pi-intercom`. It also comes from the pi 1.8.0 documentation and one read of the live registry on this machine. No prompt was sent and no turn was started.

### 18.1 Review of the OpenCode pass and the plan changes

The four owner decisions hold. Every new workstream says its tasks are requirements, not guarantees, and sections 16 and 17 repeat that. Three defects survive the pass.

- **The workstream numbers do not line up.** The adapters plan has WS9 for Codex and WS11 for OpenCode, so WS10 is unused. The team plan has WS10 for Codex and WS11 for OpenCode. This pass adds WS12 to both and does not renumber Codex; the owner chooses.
- **The dependency diagrams stopped early.** The adapters diagram reached WS9 and the team diagram reached WS10, while the WS11 sections had no edge. Both diagrams now name WS11 and WS12.
- **The team plan called pi spawn undocumented.** Its out-of-scope line deferred pi "until documented", and pi documents `--print`, `--session-id`, `--name` and `--mode rpc`. The line now points at this section and WS12.

One more correction belongs to the code, not to the plans. The pi row of `CHANNELS` in `packages/mcp/core/agents/_intercom-hosts.js` names `@pixu1980/pi-intercom` and cites `github.com/nicobailon/pi-intercom`. The installed package is 0.1.0 from `github.com/pixu1980/pi-coding-agent-extensions`. Its note also describes a local broker and an upstream `intercom` call. The extension that runs here has no broker: each session binds its own unix socket and writes one registry record. Section 16.1 asked for the Codex row to be replaced after conformance; the pi row carries the same kind of defect today.

Section 17 fails two of the 67 Markdown guardrails on this machine: sentence length and a repeated paragraph opener. Section 18 is checked against the same rule set before merge.

### 18.2 What pi is, as a runtime

pi offers three substrates, and they answer different questions.

1. **The session file.** One JSONL per session under `~/.pi/agent/sessions/<dir>/<stamp>_<id>.jsonl`. The header carries `id` and `cwd`, and a `toolResult` carries `toolCallId`. A rename appends a `session_info` row. The file says nothing about the process.
2. **The in-process extension.** pi loads extensions in the session process. `@pixu1980/pi-intercom` binds one unix socket per session and writes `~/.pi/agent/intercom/peers/<hash>.json`. The record carries `id`, `name`, `cwd`, `pid`, `socketPath`, `model`, `busy`, `startedAt` and `updatedAt`.
3. **RPC mode.** `pi --mode rpc` runs a child process controlled by JSONL on stdin and stdout. It accepts `prompt`, `steer`, `follow_up`, `abort`, `get_state` and `get_last_assistant_text`. A prompt answers with a `disposition` of `started`, `queued` or `handled`. `get_state` reports `isStreaming`, `sessionId`, `sessionName` and `pendingMessageCount`.

No substrate attaches to a pi session a person already opened, except the extension inside it. RPC mode is a process the caller starts and therefore owns. That fact decides the integration: on pi the socket is not sugar, it is the only path into a live chat.

Identity is caller-chosen here too. `--session-id <id>` creates the session with the id the caller supplies. `PI_SESSION_ID` and `PI_SESSION_FILE` reach every shell-tool command.

### 18.3 The paradigm mapped one capability at a time

- **discover.** Codex reads `thread/list` from its app server. On pi, read the registry record or call `intercom_peers`. The record carries `cwd`, so a project scope is a filter instead of a scan of every project.
- **observe.** Codex reports runtime status and a `Stop` hook. On pi there are three proofs. The registry `busy` flag is an event: `agent_start` sets it and `agent_settled` clears it. RPC `get_state.isStreaming` is a fact from the process that owns the turn. The transcript proves one thing only, an unanswered `toolCallId`.
- **deliver.** Codex runs `codex queue`. On pi, `intercom_send` sends, or RPC `prompt` and `follow_up`. The socket answers with an ack `{ ok, id, queued }`, and RPC answers with a `disposition`.
- **activate.** Codex runs `codex queue --resume`. On pi, `intercom_send` accepts `deliverAs: "steer"`, and RPC accepts `streamingBehavior`. Nothing on the socket path starts an idle session.
- **spawn.** Codex runs `exec --worktree`. On pi, run `pi --session-id <id> -n <name> --print "<bootstrap>"`, or `pi --mode rpc --session-id <id> -n <name>` for a worker the orchestrator keeps.
- **identity.** Codex assigns the id. pi accepts a caller-chosen one, so a roster can reserve membership before the process starts.
- **interrupt.** Codex calls `turn/interrupt`. On pi, RPC `abort` and `clear_queue` stop a worker the caller owns. On the socket path the capability is `unsupported`, because a message steers and never stops.
- **permission.** Codex has an app-server and a sandbox policy. pi asks in its own terminal and publishes no cross-process approval. The adapter reports `unsupported` and approves nothing.

pi has no worktree flag. Isolation is a `git worktree add` by the caller plus the process working directory, and `projectKey(cwd)` already gives a worktree its own key.

### 18.4 The recipe on the selected ledger

1. **Resolve the peer.** Read the registry records or call `intercom_peers`. Match the session id first, then the exact name, then a `cwd` fragment. Reject two matches, and filter on `cwd` for the project. That closes the scope defect of section 13.1 item 5 on pi.
2. **Claim before work.** The claim stays in the rule-mcp ledger. The pi session id is the key: the registry carries it and a shell command reads `PI_SESSION_ID`. Two sessions in one folder have two keys, which closes the persona overwrite of section 13.1 item 3.
3. **Enqueue the nudge.** Call `intercom_send` with `kind: "message"` and a text that names a ledger item id. The text never carries the item. Today the envelope id is generated inside the extension, so a retry is a second delivery. Section 18.6 item 1 is the change that fixes that.
4. **Observe.** Report `working` when the registry says `busy` or RPC says `isStreaming`. Report `idle` only with a fresh record, and name the proof. Report `unknown` with the record's age when it is stale or the process is gone. An idle pi is not permission to write.
5. **Acknowledge.** An ack `ok` means accepted, and `queued` means held. Neither means read. A question is answered with the receiver's last assistant text at settle, capped at 8K characters, and withheld when autoreply is off. The answer carries `replyTo`, so the envelope id is the correlation key.
6. **Activate, only when the policy allows it.** `deliverAs: "steer"` reaches a streaming session after the current assistant turn. It never cuts into a running tool call.
7. **Spawn.** `pi --session-id <id> -n <name> --print "<bootstrap>"` runs one bounded turn and exits. `pi --mode rpc --session-id <id> -n <name>` gives the orchestrator `get_state`, `steer` and `abort` for the worker's lifetime. Reserve the id in the roster first: a second live process with that id refuses to bind.
8. **Interrupt.** RPC `abort` waits for the session to become idle before it answers. On the socket path the adapter reports `unsupported` instead of calling a steer a stop.
9. **Permissions.** There is no permission endpoint. A tool the worker lacks belongs in its argv or its settings, and an approval belongs to the person at that terminal.

Unexecuted examples follow.

```bash
# Read only: discovery and observation.
intercom_peers
ls ~/.pi/agent/intercom/peers

# Reserve a worker id, then run one turn.
pi --session-id intercom-backend -n "intercom backend" --print "Read docs/sidecar/team.md before editing."

# A worker the orchestrator keeps.
pi --mode rpc --session-id intercom-qa -n "intercom qa"
```

The `intercom_send` call is made by the model inside the session, not by rule-mcp. Section 18.6 item 3 is the change that would let the server send.

### 18.5 Two topologies, and which one delivers

- **pi as an MCP client of rule-mcp.** Remote mode is already verified for pi: `remoteModeAgents` names it, and `installPi` writes the mode it is given. The connection gives shared tools, not delivery.
- **rule-mcp as a reader of the registry.** Presence, project scope and session identity, with no new dependency. The record shape and the path are documented.
- **rule-mcp as a sender on the socket.** Server-executed delivery. It needs a stable surface from pi-intercom, because the package publishes no library entry and no command.
- **rule-mcp as the owner of RPC workers.** Delivery, observation, activation and interrupt for workers it started, and nothing for a session a person opened.

Only the last two deliver without the peer's model cooperating. The first two describe what the channel row says today.

### 18.6 What pi-intercom must add

These are the changes that make the ledger able to use the socket as a delivery plane. Each one names the reason and the fallback when it is refused.

1. **A caller-chosen envelope id.** `createEnvelope` already accepts an `id`, and `handleInbound` refuses a repeated id with the first answer. Neither `SendRequest` nor the `intercom_send` schema exposes the field. Thread it through both, so the ledger item id becomes the idempotency key. Gate: two sends with one id produce one delivery and the same ack.
2. **A seen map that survives a restart, or a stated limit.** The receiver remembers 512 ids in memory. A restart forgets them, so a replay is delivered again. Either persist accepted ids under `<root>/sessions/<id>.json`, or document that dedup is per process and let the ledger refuse the replay. The second is cheaper and matches the file ledger.
3. **A surface a process that is not a pi session can call.** Today only a pi session with the extension loaded can send. An orchestrator would reimplement `serializeEnvelope` and `sendEnvelope` from source. A `pi-intercom send|peers|inbox --json` command, with the same policy, rate limit and sender check, removes that duplication. If the owner refuses it, the adapter reports `deliver: model` and says the server cannot send.
4. **An interrupt kind, or an explicit refusal.** A `kind: "interrupt"` would let a lead stop a worker over the socket. RPC `abort` already covers a worker the orchestrator owns. Until then the adapter reports `unsupported`, which the contract allows.
5. **A stated compatibility baseline.** The installed package declares pi 1.7.0 as its tested host, and this machine runs pi 1.8.0. The adapter and the ledger must record the pair they were exercised against.
6. **Nothing about worktrees.** pi has no worktree flag, so isolation belongs to the caller.

Items 1 and 3 decide whether the ledger can deliver without a model turn. Item 2 decides whether a crash replays work.

### 18.7 Guards and failure modes

- **Renamed sessions.** `session_info_changed` republishes the name, and pi generates one when the person did not set it. Prefer the session id in a roster, and treat a name as a fallback.
- **Stale is not dead.** A hung process refreshes no record for 150 seconds, so a stale record is a suspicion. A dead pid is pruned on read. Neither is an `ended` event, because pi publishes none.
- **An idle flag is not permission.** `busy: false` means no run is active. Ownership stays in the ledger.
- **`accept off` and the command policy.** `PI_INTERCOM_ACCEPT=off` refuses every envelope, and the `safe` policy refuses session-control commands. A nudge sent as a command can be refused with `refused: true`, so a ledger nudge is a message.
- **Two roots.** `PI_INTERCOM_DIR` and `PI_INTERCOM_SOCKET_DIR` move the registry and the socket. Two processes with different values never see each other, so the adapter prints the root it read.
- **The extension is optional.** `--no-extensions` removes the tools and the socket, and so does a missing package. A worker without the extension has no channel, and the adapter says `unsupported`.
- **Caps.** An envelope is 256 KiB and a text is 32K characters, and an answer is 8K. A nudge carries an item id, not an item.
- **Rate.** Twelve envelopes per sender per recipient per minute. A ledger that nudges on every write reaches that limit.
- **One process per session id.** A resumed session in a second terminal refuses to bind. That is the fence a roster needs, and a failure the spawner must report.
- **Windows.** The extension refuses to start there.

### 18.8 What to implement, and the gates

- One pi adapter under `packages/mcp/core/agents/peers/`, reading the registry for presence and the transcript for the last turn.
- A record reader with a fixture cut from a real registry record, plus a fixture for the stale boundary.
- A fake socket server in the test file, so ack, `queued`, a duplicate id and a refusal run without a second pi.
- A fake RPC child, so `prompt` disposition, `steer`, `abort` and `get_state` run without a model.
- One spawn argv builder per worker mode, built as an array and never as a shell string.
- One real pi pair in both directions and one spawned RPC worker, with the changed paths recorded so a verdict can be invalidated.
- The `CHANNELS.pi` row rewritten after conformance, with the installed package as the source and the socket as the mechanism.

The task lists are in [adapters WS12](../plans/_intercom-adapters.md#ws12-pi-runtime-extension-the-registry-and-the-socket) and [team WS12](../plans/_intercom-team.md#ws12-pi-runtime-gates).

### 18.9 Verdict

pi is where this paradigm is cheapest to complete and hardest to prove. It has caller-chosen identity, an acknowledged delivery, an explicit busy flag and a steering input. It has no completion proof, no interrupt on the live path, and no permission protocol.

Two changes matter, and both are in pi-intercom. One is a caller-chosen envelope id. The other is a way for a process that is not a pi session to send. Until both land, the honest answer for pi delivery is `model`. The honest answer for pi interrupt is `unsupported`.

### 18.10 Verification

This pass ran `git status` and `git diff --stat`. It read the plans, the analysis, the installed package, the pi documentation and three live registry records. It sent no envelope, started no pi process and ran no RPC command. The new section passes all 67 `rule-styleguide-markdown` guardrails.

## 19. GitHub Copilot CLI integration with the selected ledger design (2026-12-07)

This pass reviews section 18 and the plan changes it made. It then maps the same paradigm onto Copilot CLI, the fifth host in the catalog. Evidence comes from Copilot CLI 1.0.103 on this machine, its help output, and four documentation pages read on 2026-12-07. No prompt was sent and no Copilot session was started.

### 19.1 Review of the pi pass, and one correction to the research record

Section 18 holds against its sources. The registry, the socket and the three RPC answers are as it states. The chapter adds WS12 to both plans and leaves the numbering gap of 18.1 to the owner.

One row of `LOOKED_AT` is wrong. It records Copilot as "the coding agent is driven by issues and pull requests, not by messages between windows". That sentence describes the cloud coding agent. Copilot CLI is a local process with a hook surface, and it is the richest of the five hosts at the gate a team needs. The row stays until WS13 rewrites it, because the table changes with a pinned version, not with a paragraph.

### 19.2 The three surfaces that carry the name Copilot

Treating them as one product is the defect this section removes.

- **Copilot CLI.** A local process with sessions, hooks, plugins, skills, MCP, an ACP server mode and a fleet mode. This is the only surface an orchestrator can reach, and it is the subject of the rest of this section.
- **Copilot cloud agent.** Issues and pull requests drive it, in an ephemeral sandbox. Hooks fire from a subset, only `bash` entries are honored, and the sandbox is destroyed when the job ends.
- **Copilot in the editor.** Chat sessions and agents inside one window. No messaging between windows is documented.

### 19.3 What the CLI documents

Help output is authoritative for version 1.0.103.

- `-p, --prompt` runs one prompt and exits, and `--output-format json` emits JSONL records.
- `--session-id <id>` resumes a session or sets the UUID for a new one. `-n, --name`, `-r, --resume` and `--continue` address the others.
- `--acp` starts the process as an Agent Client Protocol server.
- `--trust-folder` trusts a folder's hooks for one non-interactive session, and it conflicts with `--session-id`.
- `--fleet` runs parallel subagents inside one session. The programmatic page says it is not supported in ACP server mode.
- `--allow-tool` and `--deny-tool` accept kind filters, for example `write(path)` and `shell(git:*)`.
- `--extension-sdk-path` overrides the bundled `@github/copilot-sdk` that the CLI injects into extension subprocesses.

A second page, the hooks reference, documents the events a session fires.

- `sessionStart` carries `sessionId`, `cwd` and `source`, and its output is `additionalContext`.
- `sessionEnd` carries a `reason` of `complete`, `error`, `abort`, `timeout` or `user_exit`.
- `userPromptSubmitted` carries the prompt text. Its `modifiedPrompt` output is honored only by SDK programmatic hooks, and command and HTTP output is dropped.
- `agentStop` carries `transcriptPath` and `stop_hook_active`, and `decision: "block"` plus `reason` forces another turn.
- `preToolUse` and `permissionRequest` accept `allow`, `deny` or `ask`, and `preToolUse` can also rewrite `modifiedArgs`.
- `subagentStart` accepts `additionalContext`, and `subagentStop` accepts `modifiedResponse`.
- `postToolUse`, `postToolUseFailure` and `notification` can inject `additionalContext`.
- Command hooks are fail-closed on error for `preToolUse`, while a timeout is fail-open.
- After eight consecutive `block` continuations the CLI ends the turn anyway.

Hook files load from policy, `.github/hooks/*.json`, `~/.copilot/hooks/*.json`, an inline `hooks` block in settings, and installed plugins. The same page says the CLI also reads `.claude/settings.json` hooks, so one install can serve two hosts.

ACP defines `session/new`, `session/prompt`, `session/cancel` and `session/update`, plus `session/load` and `session/resume` behind declared capabilities. Copilot publishes that it can act as the server.

Three things the pages do not establish, and this section does not claim.

- No cross-session messaging exists, so one Copilot window cannot address another.
- No live session registry exists, and `copilot sessions` only imports a file.
- No documented path carries text into a session a person already opened.

### 19.4 The paradigm mapped one capability at a time

- **discover.** There is no registry to read. A roster claims a UUID through `--session-id`, and that claim is the only reliable lookup. Discovery of a person's live window is `unsupported`.
- **observe.** Hooks are the proof. `agentStop` marks the end of a turn, `sessionEnd` carries the reason, and `sessionStart` names its source. ACP `session/update` covers a worker the orchestrator drives. A killed process leaves no record at all.
- **deliver.** Pull, not push. `sessionStart` injects `additionalContext`, and `agentStop` returns its `reason` as the next prompt. The host delivers at its own event, and the server cannot send.
- **activate.** Only a stop boundary forces a turn. `agentStop` decides `block`, the eight-block guard bounds the loop, and nothing starts an idle session.
- **spawn.** `copilot -p "<bootstrap>" --session-id <uuid> -n <name> -C <dir>` runs one bounded turn. `copilot --acp` gives the orchestrator `session/prompt` and `session/cancel` for a worker it owns.
- **identity.** The caller chooses the UUID, as on pi and OpenCode. `--trust-folder` cannot be combined with it.
- **interrupt.** ACP `session/cancel` on an owned worker. A hook cannot stop a run, because `preToolUse` denies one tool call and never ends the turn.
- **permission.** This is the strongest host of the five. `permissionRequest` and `preToolUse` return a real `deny`, and a failed command hook denies the call. A write perimeter can be enforced here, which is what the team plan asks for in WS3.

That pairing is unusual. Copilot is first at the gate and last at the channel. It can stop a worker from writing, and it cannot carry a message to one.

### 19.5 The recipe on the selected ledger

1. **Resolve the member.** Use the roster's UUID. Do not search by name across projects, because no registry exists to scope the search. A member without a reserved id is `unsupported`.
2. **Claim before work.** The roster writes the member record with the UUID, then starts the process with `--session-id <uuid>`. Nobody can reserve an id in a window a person already opened.
3. **Enqueue the nudge.** There is no send. The ledger item waits for the member's own `sessionStart` or `agentStop`, and the member reads it there.
4. **Observe.** A `sessionStart` hook proves the process began, and an `agentStop` hook proves a turn ended. A missing hook payload is `unknown`, never `idle`. A member that installed no hooks is invisible.
5. **Acknowledge.** The hook prints one JSON object, and the CLI consumes it once. That is a delivery proof, not an acknowledgment by the model. Only a later `agentStop` that names the item proves the read.
6. **Activate.** Return `{"decision":"block","reason":"Read ledger item <id> before continuing."}` from `agentStop`, with `stop_hook_active` checked. An idle member stays pending, because nothing can wake it.
7. **Spawn.** `copilot -p "<bootstrap>" --session-id <uuid> -n <name> --output-format json -C <worktree>` runs one turn and exits. For a long-lived worker, `copilot --acp` and one `session/new` per member.
8. **Interrupt.** ACP `session/cancel` for a worker the orchestrator started. Report `unsupported` for anything else.
9. **Permissions.** Deny in `preToolUse` with a `permissionDecisionReason`, and let `permissionRequest` answer the rest. Never add `--allow-all` on a worker's behalf.

Unexecuted examples follow. Each placeholder is a shell variable or a roster value.

```bash
# One bounded worker turn, with a caller-chosen session id.
copilot -p "Read docs/sidecar/team.md and your ledger item, then work." \
  --session-id "$INTERCOM_COPILOT_SESSION" -n "intercom backend" -C /abs/worktree --output-format json

# A worker the orchestrator drives over ACP.
copilot --acp

# Resume by the id the roster reserved.
copilot -r "$INTERCOM_COPILOT_SESSION" -p "Read your ledger item."
```

A hook header and the two outputs a pull needs follow.

```json
{
  "version": 1,
  "hooks": {
    "sessionStart": [{ "type": "command", "exec": "rule-mcp", "args": ["guard", "session-start"] }],
    "agentStop": [{ "type": "command", "exec": "rule-mcp", "args": ["guard", "agent-stop"] }],
    "preToolUse": [{ "type": "command", "exec": "rule-mcp", "args": ["guard", "structure"] }]
  }
}
```

```json
{ "additionalContext": "Intercom ledger has 2 pending items for this session. Read them through the team workflow." }
```

```json
{ "decision": "block", "reason": "Intercom ledger item itm_0001 is pending. Read it and acknowledge the id before continuing." }
```

### 19.6 Two topologies, and which one delivers

- **Copilot as an MCP client of rule-mcp.** Already installed on this machine, as a stdio server in `~/.copilot/mcp-config.json`. It gives shared tools, not delivery.
- **rule-mcp as a hook writer.** `.github/hooks/*.json` or `~/.copilot/hooks/*.json`, with the `guard` subcommands. The host pulls and continues at its own events. This is the base path, and it needs no new capability from Copilot.
- **rule-mcp as an ACP client.** `session/new`, `session/prompt` and `session/cancel` for workers it started. No attach to a person's window.
- **rule-mcp as a sender.** `unsupported`, for the reason section 19.3 gives.

Starting rule-mcp does not start Copilot, and starting Copilot does not start rule-mcp. The two have separate jobs, as with the other four hosts.

### 19.7 What rule-mcp must add for Copilot

- A hook writer for `sessionStart`, `agentStop` and `preToolUse`, with `exec` and `args` and no shell string.
- Two `guard` subcommands, `session-start` and `agent-stop`, that answer pass-through JSON when nothing is pending.
- An `agent-stop` answer that carries one item id and checks `stop_hook_active`, so the eight-block guard is never reached.
- A ledger read at `sessionStart` that names the count and the ids, never the items.
- A test that a `.claude/settings.json` hook written for Claude is read by Copilot too, or a note that it is not.
- An install that leaves Copilot alone when it is not a team member.

### 19.8 Guards and failure modes

- **Trust.** Repository hooks need workspace admission, and `--trust-folder` is the one-shot form. A worker started without trust loads no project hook.
- **Sandbox.** Command hooks from a repository, a user or a plugin run inside the session sandbox, and policy hooks run on the host. A hook that needs a file outside the grants fails.
- **Fail-closed, fail-open.** A crashed `preToolUse` denies a tool call, and a timeout lets it through. The perimeter inherits that difference.
- **Output.** Hook output is bounded at 10 MiB, and two JSON objects concatenate into invalid JSON. One object, one line.
- **Prompt injection.** A command hook cannot modify the prompt. `userPromptSubmitted` output is dropped, so prompt-time context requires an SDK hook.
- **Runaway.** Eight consecutive blocks end the turn. `stop_hook_active` is the only loop guard.
- **Two surfaces.** The cloud agent honors only `bash` entries, drops the user hook directory, and destroys its files. A hook that writes evidence must not assume otherwise.
- **No record.** A killed process leaves nothing to read. `unknown` is the only honest answer.

### 19.9 What to implement, and the gates

- One adapter module under `packages/mcp/core/agents/peers/` with `discover`, `observe`, `deliver`, `wake`, `spawn` and `interrupt`, each answering `{ ok, proof }` or `unsupported`.
- A hook-output encoder with a fixture per event, and a fake hook host that feeds payloads from the linked reference.
- A fake ACP client, so `session/new`, `session/prompt` and `session/cancel` run without a Copilot process.
- A `.claude/settings.json` cross-read test, because the same install may serve two hosts.
- One real Copilot worker with a lead on another host, then the roles reversed, and the changed paths recorded.
- The `LOOKED_AT.copilot` row and a `CHANNELS` row rewritten after conformance, with the installed version as the source.

Task lists live in [adapters WS13](../plans/_intercom-adapters.md#ws13-github-copilot-cli-extension-after-first-host-acceptance) and [team WS13](../plans/_intercom-team.md#ws13-github-copilot-cli-portability-gates).

### 19.10 Verdict

Copilot closes the gap the team plan cares about most and leaves open the one the sidecar plan cares about most. It can deny a write with a documented verdict, which turns the perimeter from prose into a gate. It cannot deliver a nudge, so a pair with a Copilot peer runs on pull alone.

So the capability row is asymmetric, and it should be published that way. Discover no, except a roster claim. Observe through hooks only. Deliver pull-only. Activate at a stop boundary. Spawn yes. Interrupt ACP-only. Permission yes, the strongest of the five.

### 19.11 Verification

This pass ran `copilot --version`, `copilot --help`, `copilot plugin --help`, `copilot sessions --help`, `copilot workflow --help` and `copilot app --help`, and read four documentation pages. It sent no prompt, started no session and installed no hook. The new section is checked against all 67 `rule-styleguide-markdown` guardrails.

## 20. OpenCode TUI compatibility review (2026-12-10)

Scope: the intercom feature on `feat/intercom` at `da5691bf`, against the OpenCode TUI installed on this machine. Evidence: the code at that commit, the OpenCode TUI, MCP and permission pages, `opencode mcp list`, and the installed config. It also includes `~/.local/state/opencode/service.json`, the adapter tests, and two read-only `rule_tool_state` calls from this TUI.

### 20.1 Verdict in one line

Install and command surface are compatible. Discovery and observation are implemented and unit-tested. Delivery and activation are not functional end to end. On this TUI the sidecar gets `unsupported` and falls back to the outbox.

### 20.2 What works

- **Config shape.** The installer writes OpenCode V2, not V1. It uses `mcp.servers`, a `command` array that already holds the arguments, and `disabled` instead of `enabled`. It sets `oauth: false` when a header carries the bearer. `opencode mcp list` answers `rule-mcp connected`. Evidence: `packages/mcp/cli/installers/_writers-opencode.js:4-13,22-38,80-100`; the installed `opencode.json`.
- **Command surface.** `/rule-sidecar` is installed at `~/.config/opencode/command/rule-sidecar.md`. Its body names `rule_tool_state` with `host`, reads `deliver:` and `wake:`, and states that a message cannot approve a permission request. Evidence: the installed command, lines 13-17 and 41-42; `packages/mcp/core/agents/commands/_bodies-sidecar.js:70-74,92-94`.
- **Client mapping.** `hostFromClient` maps the handshake name to `opencode`, and a live call without `host` resolved `host: opencode`. Evidence: `packages/mcp/core/agents/peers/_client-host.js:13-21`; the live call.
- **Adapter unit.** Discovery excludes `parentID`, prefers the claim marker, and refuses an ambiguous title. Delivery is a queued prompt with an idempotency key and a 409 on reuse. A permission request is surfaced, never answered. The adapter suite passes: 17 tests across the OpenCode and state files. Evidence: `packages/mcp/core/agents/peers/_opencode.js`; `.../__tests__/_opencode.test.mjs`.

### 20.3 Findings

| #   | Severity | Finding                                                                         | Evidence                                                                                                                                                                                   | Effect on the TUI                                                                                                                                    |
| --- | -------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | critical | The OpenCode adapter is registered only when `RULE_MCP_OPENCODE_URL` is set     | `packages/mcp/core/agents/peers/index.js:49,63`; `packages/mcp/cli/installers/_env.js`; installed config; shell has `OPENCODE=1` but no URL                                                | The live `rule_tool_state` answers `state: unsupported, this build has no adapter for that host`; the sidecar falls back to `docs/sidecar/outbox.md` |
| C2  | critical | The adapter is async, the screen is sync                                        | `peers/_opencode.js:74,87`; `core/agents/_peer-message.js:74,93`; live probe with the URL set                                                                                              | `peerScreen` throws `Cannot read properties of undefined (reading 'sessionId')`; no test covers `host=opencode` through the screen                   |
| C3  | critical | Nothing calls `adapter.deliver` for a server executor                           | `_peer-message.js:34` calls it only for `executor: "model"`; no send or deliver tool; `grep .deliver(` finds no other production caller                                                    | The screen says "the server sends it", but no tool sends; the verdict is never delivered                                                             |
| C4  | critical | An idle TUI session cannot be woken                                             | `peers/_opencode.js:43-51,102-105,127-129`; `activate` is claimed `server` but no `activate()` method exists                                                                               | A queued verdict waits for the person to run the session; the sidecar cannot hand the next step to an idle peer                                      |
| H1  | high     | `projectDir="."` is sent as the API `directory`, which expects an absolute path | `tools/state/_register.js:28`; `tools/state/_state.js:114`; `peers/_opencode.js:66,120`                                                                                                    | Discovery and claim can match nothing, or the wrong project on a pooled server                                                                       |
| H2  | high     | Discovery reads at most 50 sessions and never paginates                         | `peers/_opencode.js:66`; the API exposes `cursor`                                                                                                                                          | A peer can be missed in a project with a long TUI history                                                                                            |
| H3  | high     | `_meta["ai.opencode/sessionID"]` is dropped                                     | OpenCode MCP page; `packages/mcp/server/index.js:71` calls `callTool(name, arguments_)`; `grep _meta` finds only result metadata                                                           | No per-call session identity: a pooled or remote server cannot scope the peer to the caller's project, and team `join` cannot bind automatically     |
| H4  | high     | A permission request stalls the peer, and the state screen does not show it     | `peers/_opencode.js:110-112` surfaces and never answers; the installed command line 41 says a message cannot approve                                                                       | A queued prompt that hits `ask` waits at the TUI dialog; unattended orchestration stalls unless the TUI runs with `--auto`                           |
| H5  | high     | The service URL is env-only, and `--standalone` is not handled                  | `peers/index.js:49`; `opencode service status` prints `http://127.0.0.1:49374`; `~/.local/state/opencode/service.json` holds `url`, `pid` and `password`; `_opencode-api.js` sends no auth | A static env goes stale on restart, and a standalone TUI uses a different server                                                                     |
| M1  | medium   | `proof: "hook"` for API timestamps, and `batchId` is set to `outcome`           | `peers/_opencode.js:36-39,100`; `_peer-message.js:102-103`                                                                                                                                 | The screen prints `batch: succeeded`, so a verdict can be bound to an outcome string instead of a batch                                              |
| M2  | medium   | There is no pull path, and the team nudge is never called                       | `peers/_opencode.js:45` marks pull unsupported; `core/team/_spawn.js:147` defines `deliverNudge` with no caller                                                                            | The team ledger's pull delivery cannot reach OpenCode; only push would work, and C3 blocks it                                                        |
| M3  | medium   | The MCP protocol probe is not pinned for a remote daemon                        | OpenCode MCP page: it probes `2026-07-28` and falls back; `transport/http/index.js` speaks up to `2025-11-25`                                                                              | A local stdio server pays a short probe; a remote daemon should set `protocol: "legacy"`                                                             |
| M4  | medium   | Code Mode is the default, and the command names bare tools                      | OpenCode MCP page: tools group under `tools.<server>.<tool>`                                                                                                                               | Not fatal, but the model must find the Code Mode path; the body does not say so                                                                      |
| M5  | medium   | The adapter is pinned to 2.4.5, the running service reports 2.5.0               | `peers/_opencode-api.js:7`; `~/.local/state/opencode/service.json`                                                                                                                         | The exercised version and the running version differ; re-run the suite against the running one                                                       |
| M6  | medium   | A queued prompt in a non-active tab has no documented notification              | OpenCode TUI page: tabs, `/sessions`, `Ctrl+O`; no external-prompt notice                                                                                                                  | The person may not see the verdict until they open the session                                                                                       |

### 20.4 The TUI flow as it runs today

1. The person opens a peer session in a TUI tab and names it in the sidecar chat.
2. The sidecar calls `rule_tool_state peer=<name> host=opencode`.
3. The installed server answers `state: unsupported`, because no adapter is registered. The sidecar is told to use `docs/sidecar/outbox.md`.
4. If `RULE_MCP_OPENCODE_URL` is set to the service URL, step 2 throws instead of answering.
5. If the screen awaited the adapter, discovery and observation would work; `deliver:` would print a sentence, `wake:` would say unsupported, and no send would occur.
6. The flow stops at step 2 or step 5. It never reaches the peer.

This is the same wall the Claude pass recorded, with a different cause. The channel is not missing. The wiring between a correct adapter and the tool that should use it is.

### 20.5 What would make it functional, in order

1. **Register the adapter from the runtime.** When `RULE_MCP_OPENCODE_URL` is absent, read `~/.local/state/opencode/service.json` for `url` and `password`, and send the password when the API asks. Keep the env as an override. Document `--standalone` as a separate URL.
2. **Make the screen await the adapter.** `peerScreen` becomes async, or a sync cache is preloaded; add a `host=opencode` case to `packages/mcp/tools/state/__tests__/_peer-host.test.mjs` with a fake API.
3. **Add the send path.** One tool or team action calls `adapter.deliver(session, item).run()`, with the ledger item id as the idempotency key. Make `deliver` lazy so building a screen cannot send.
4. **Add activation as a separate capability.** `activate()` uses `resume: true`; `delivery: "steer"` stays a declared policy. Alternatively, watch `session.idle` on `/api/event` and activate then. Report queued, activated and acknowledged as three outcomes.
5. **Carry the per-call session id.** Read `request.params._meta["ai.opencode/sessionID"]` in the MCP handler. Pass it through `callTool`. Use it to scope the project and to bind a team member. Treat it as opaque, never as authentication.
6. **Show the pending permission.** Add it to the state screen, and make the sidecar stop and tell the person instead of waiting.
7. **Resolve the project and paginate.** `path.resolve(projectDir)` before the API call; follow `cursor` until the peer is found or the list ends.
8. **Fix the semantics.** A runtime API is not a hook; `outcome` is not a batch id. Add a proof that names the runtime, and bind the batch to a commit or prompt id.

### 20.6 Verdict

The OpenCode TUI is compatible with intercom at install, config and command level. It is partially compatible at discovery and observation, and not compatible at delivery and activation. The adapter is the right design and its unit tests pass. The feature is not reachable from the TUI. The adapter is not registered, the screen cannot await it, and no tool calls its send.

Until C1 to C4 are closed, the honest state is the one the tool already prints. The pair on OpenCode TUI is `unsupported`, and the outbox is the only channel.
