# Intercom: weak points found in review

Date: 2026-12-14. Source: an architecture review run for a port of this feature into a sibling
project. It read `feat/intercom` at `4de142c3` and the uncommitted work on top of it. Each row
names the code, the effect and a proposed fix. Nothing here is implemented.

## Already fixed in the uncommitted work

- `tools/team/_actions.js` dispatched from `IMPLEMENTED`, which had no `acknowledge`. The schema enum
  `TEAM_ACTIONS` had it. A worker could not acknowledge through the tool. The working tree now
  dispatches from `TEAM_ACTIONS`. Proposed next step: one map from action name to handler, with the
  enum derived from it, and a test that calls every action through the tool.
- The team and turn keys used `projectKey(resolve(cwd))`. A worktree, a subdirectory or a symlinked
  path got another key. The new `core/session/_repository-root.js` fixes the key.

## Still open

| Weak point                                                                  | Where                                                                              | Effect                                                                                                                       | Proposed fix                                                                                                                                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Read-modify-write with no lock, through one fixed `${file}.tmp`             | `core/team/_team-store.js`, `core/session/_turns.js`                               | Two hooks writing at once lose an update or rename a torn file                                                               | Per-file lock (exclusive create, stale bound), a unique tmp name per writer, a revision checked before rename                                        |
| One JSON file holds the lead and every member                               | `writeTeam` callers, `core/team/_pull.js`                                          | Every member prompt rewrites the whole team                                                                                  | `team.json` for membership, one file per member for assignment and items                                                                             |
| Ids sanitized by stripping characters                                       | `cleanId`, `teamFile`                                                              | Distinct ids collide; an empty id becomes `.json`                                                                            | Reject invalid ids, hash valid ones into file names                                                                                                  |
| An unreadable record reads as "no team"                                     | `readTeam`, `readTurn`, `perimeterVerdict`, `commitAsk`                            | The perimeter allows and the commit gate is skipped                                                                          | ENOENT means no team; any other error answers `ask` and names the file                                                                               |
| The tool defaults `repository` to `"."`                                     | `tools/team/_actions.js`, `tools/team/_join.js`                                    | The key comes from the server process cwd, which a daemon does not share with the project                                    | Take the repository from the session, or refuse                                                                                                      |
| Lead-only actions trust a `caller` argument                                 | `tools/team/_assign.js` `leadRefusal`, `assignStep`                                | Any session that knows or guesses the lead id acts as lead                                                                   | Read the caller from the session the server sees, never from an argument                                                                             |
| Refusals print the lead's session id                                        | `leadRefusal`, `core/team/_perimeter.js` reasons                                   | The id that unlocks lead actions is handed to every worker                                                                   | Name the role, not the session id                                                                                                                    |
| `createTeam` has no existence check                                         | `core/team/_team-record.js`                                                        | A second create replaces the lead and every member                                                                           | Refuse an existing team id                                                                                                                           |
| `join` binds any unbound member to the claimed id                           | `bindMember`, `tools/team/_join.js`                                                | Any session can take a reserved member's place                                                                               | A one-time join token minted at reserve, carried only in the spawn bootstrap, stored hashed                                                          |
| The Stop loop guard is `stop_hook_active`, a Claude Code field              | `cli/guard/_turns.js`, `pullContinuation`                                          | A host without that field re-blocks every Stop while an item is owed                                                         | Count continuations per item in the member record; at most one per turn                                                                              |
| The perimeter sees file tools only; only `git commit` is lead-only          | `cli/guard/_perimeter.js`                                                          | `sed -i`, `tee`, `>`, `cp`, `mv`, `rm`, push, reset and rebase pass                                                          | Classify bash mutations (targets and git verbs) and apply the same prefixes                                                                          |
| Same spawn flags for five hosts; `--worktree` only on Claude; `-p` headless | `core/team/_spawn.js`                                                              | Unverified flags; isolation silently downgraded; an `ask` nobody can answer                                                  | A per-host table of verified flags; the server runs `git worktree add` and starts every host there; refuse headless with shared isolation            |
| No deadline on the OpenCode HTTP call                                       | `core/agents/peers/_opencode-api.js`                                               | A hung server hangs the tool call                                                                                            | A deadline in the adapter contract; a conformance case with a fake that never answers                                                                |
| The pi extension calls `spawnSync` per event and fails open                 | `cli/install/_hook-writers-pi.js`                                                  | pi's event loop blocks per hook; a guard timeout allows the event                                                            | An async child with a timeout; on failure, `ask` for a team member                                                                                   |
| Codex commands go to `~/.codex/skills`                                      | pending ADR `expose-codex-commands-as-native-skills-and-hide-the-catalog-in-codex` | Codex docs list `$HOME/.agents/skills` and `$REPO_ROOT/.agents/skills`, not `~/.codex/skills`; custom prompts are deprecated | Write command skills to a documented root and keep the `[[skills.config]]` block; check name collisions, since Codex does not merge same-name skills |

## Codex documentation read

- `learn.chatgpt.com/docs/custom-prompts`: "Custom prompts are deprecated. Use skills for reusable
  instructions that Codex can invoke explicitly or implicitly."
- `learn.chatgpt.com/docs/build-skills`: skill roots are `$CWD/.agents/skills`,
  `$CWD/../.agents/skills`, `$REPO_ROOT/.agents/skills`, `$HOME/.agents/skills`, `/etc/codex/skills`
  and the bundled set. Skills are invoked with `$` or from `/skills`. `[[skills.config]]` in
  `~/.codex/config.toml` disables a skill by `path` or `name`.

## Second review, same day

### One more weak point in the uncommitted work

| Weak point                                                          | Where                                                       | Effect                                           | Proposed fix                                                                                   |
| ------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Team setup defaults a role's writable scope to the whole repository | `docs/plans/_team-setup-interview.md`, follow-up correction | In shared-tree mode there is no fence by default | A role with no prefixes owns nothing; derive each member's prefixes from its plan step's files |

### Improvements worth considering

- **Owned workers through a runtime protocol.** Section 13.2 of `intercom.md` separates workers the
  orchestrator starts from chats a person opened. For the first case every host now has a protocol that
  gives turn ends, delivery, interrupt, usage and permission requests: Codex app-server, `pi --mode
rpc`, `claude -p` with stream-json and `--permission-prompt-tool`, and native ACP for Copilot CLI
  and OpenCode. The ACP registry also lists Claude, Codex and Pi through adapters. A turn end is a
  stronger idle proof than a hook ledger, and a permission request answered by policy removes the
  "ask that reaches nobody" in headless workers.
- **One policy function.** Hooks, protocol permission requests and Claude's permission-prompt tool can
  call the same decision: allow inside the step's files, escalate outside, send destructive commands to
  a person. A message from another agent never counts as approval; Claude's own docs say so.
- **A frontier, not one next step.** `rule_tool_next` gives one step. A scheduler needs every ready
  step, and must never run two that share a file.
- **Daemon identity.** Section 14.4 already names the gap: dispatch carries no connection identity.
  Pass the request context into dispatch before more than one member shares the daemon.

### Sources read

- `code.claude.com/docs/en/agent-teams`, `cross-session-messaging`, `channels`
- `agentclientprotocol.com/get-started/agents.md`, `/protocol/tool-calls`
- `learn.chatgpt.com/docs/app-server`
