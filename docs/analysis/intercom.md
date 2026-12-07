# Intercom: multi-agent orchestration, roles and server capacity

Status: `draft for review`.
Written 2026-12-06 on branch `feat/intercom`.
Audience: a person and any coding agent reviewing the design. Every claim names the file or the command it was read from, so a reviewer can re-run it and disagree with evidence.

## 1. What this document answers

1. Does an orchestration mechanism exist that puts more than one agent on the work, each with a role?
2. Which roles does a whole application need, which a feature, which an audit?
3. How would the flows be managed?
4. Can the MCP server carry a team at this scale?

The short answer: the mechanics exist for a small team with a lead and a reviewer. The roles exist as review lenses, not as actors with a write perimeter. The server is not the bottleneck; tokens and human attention are.

## 2. Evidence base

| Claim                                                                                     | Evidence, re-runnable                                                                                                                         |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 19 role personas, all active                                                              | `node --import ./scripts/alias-hook.mjs -e 'import("./packages/mcp/core/review/roles/index.js").then(m => console.log(m.allRoles().length))'` |
| A persona runs audit / review / plan, not implementation                                  | `packages/mcp/core/agents/commands/_personas.js`: every body builds around `rule_tool_plan` and `rule_tool_impersonation`                     |
| Five intercom channels with a citation each                                               | `packages/mcp/core/agents/_intercom-hosts.js` (`CHANNELS`), tested by `packages/mcp/core/__tests__/_intercom.test.mjs`                        |
| A peer is found by the name a person gave the chat                                        | `packages/mcp/core/agents/_peer.js`, `findPeer`                                                                                               |
| The transcript proves one state only                                                      | `packages/mcp/core/agents/_peer.js`, `peerState`: an unanswered tool call is `working`, everything else is `unknown`                          |
| SSE serves one process for many sessions, `MAX_SESSIONS = 256`                            | `packages/mcp/transport/sse/_state.js`                                                                                                        |
| Idle reclaim after 10 minutes                                                             | `packages/mcp/core/session/_reclaim.js`, `IDLE_RECLAIM_MS = 600000`                                                                           |
| 100 swallowed errors per second means the process exits                                   | `packages/shared/utils/_storm-guard.js`, `STORM_LIMIT`                                                                                        |
| The tokensave index is about 67 MB, 24827 nodes, 2739 files, incremental sync about 0.3 s | `tokensave_status` in this repository                                                                                                         |
| Every commit pays about 0.3 to 0.9 s in hooks (sync plus census)                          | measured in this session while committing                                                                                                     |
| The sidecar refuses to send while the peer is inside a tool                               | `rule_tool_state peer=<name>`, `packages/mcp/core/agents/_peer-message.js`                                                                    |

## 3. The roles we have, and the gap

Nineteen personas, all `active` (`core/review/roles/`):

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
| Assure  | `qa`, `security`, `performance`, `a11y`, `i18n`, `privacy`              |
| Explain | `docs`                                                                  |

Fifteen of the nineteen cover this scope. The four left out are situational: `ai` only for AI features, `devx` for toolchain work, `oss` and `supply-chain` only when publishing.

### 4.2 A feature

| Step      | Role                                                                            | Rule                                    |
| --------- | ------------------------------------------------------------------------------- | --------------------------------------- |
| Design    | `architect`, or `simplicity` when the change is small                           | one of the two, never both              |
| Implement | the owner of the surface: `frontend`, `backend`, `data` or `ai`                 | exactly one owner per step              |
| Gate      | `qa`                                                                            | every feature                           |
| Guard     | exactly one of `security`, `a11y`, `performance`, `privacy`, chosen by the risk | one guardian per feature, not the panel |
| Explain   | `docs`, when the change is user-facing                                          | optional                                |

The rule that keeps a feature affordable is in the table: **one guardian, chosen by risk**. Running all four guardians on every feature is how a team turns a two-hour change into a two-day one.

### 4.3 An audit

| Step              | Roles                                                                        |
| ----------------- | ---------------------------------------------------------------------------- |
| Frame             | `architect` and `simplicity`, neither of whom wrote the code                 |
| Inspect by domain | `security`, `a11y`, `performance`, `privacy`, `supply-chain`, `i18n`, `docs` |
| Coverage          | `qa`, on the tests the change added                                          |
| Chair             | `simplicity`, merging findings and removing duplicates                       |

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
| Run one persona operation             | yes           | `/rule-planning <audit\|review\|plan> <persona> <prompt>`                        |
| Advance a plan step                   | yes           | `rule_tool_next`                                                                 |
| Read a peer's state                   | yes           | `rule_tool_state peer=<name>`                                                    |
| Send to a peer                        | yes, per host | `CHANNELS` in `_intercom-hosts.js`: pi, Claude, Codex, Devin, opencode           |
| A fallback with no channel            | yes           | `docs/sidecar/outbox.md`                                                         |
| One writer for the orchestration area | partly        | `docs/sidecar/` is stated as the only area a sidecar writes; nothing enforces it |
| A shared turn token                   | **no**        | only Claude offers an idle notice; everywhere else the transcript is read        |
| A write perimeter per role            | **no**        | nothing                                                                          |
| An assigner                           | **no**        | nothing                                                                          |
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
5. **Guardian choice.** Fixed by the surface (frontend implies `a11y`), or chosen by the change's risk each time? [default: chosen by risk, with the surface only narrowing the candidates]
6. **Audit independence.** Is a fresh session required for the auditor, or is a context that never wrote the code enough? [default: a fresh session, because a shared context defends its own choices]
7. **Failure path.** When a worker dies mid-step, does the lead reassign, or does a person decide? [default: the lead reassigns once, then asks]
8. **Cost ceiling.** Is there a token budget per team run that stops the run, or is cost reviewed afterwards? [default: reviewed afterwards, because a hard stop mid-plan leaves the tree half-changed]
