# Run 05 - Codex pair checks, 2026-12-21

Scope: runbook [`05-pair-codex.md`](../../05-pair-codex.md), lead host `pi`, Codex sandbox
`read-only`, Claude Code untouched.

## Done

| Step | What was checked                                           | Result                                            |
| ---- | ---------------------------------------------------------- | ------------------------------------------------- |
| 1    | Codex hooks installed and trusted (`~/.codex/config.toml`) | `hooks = true`, hook state rows present           |
| 2    | One Codex turn, `codex exec --sandbox read-only`           | hooks fired: SessionStart, UserPromptSubmit, Stop |
| 3    | `rule_tool_state peer=<uuid> host=codex`                   | state `unknown` (proof `none`), see F1 and F2     |
| 4    | `rule_tool_state peer=Sidecar host=pi`                     | state `working` (proof `hook`)                    |
| 5    | `codex queue --thread <uuid> --message ...`, no `--resume` | exit 0, `Queued message <id>`                     |
| 6    | Resume the thread: does the queued text reach the member   | yes, one user row in the rollout                  |

Not done: step 7 (team acknowledge), step 8 (Codex nudge to another host), step 9 (both turns
ended). All three need a team record; no team exists in this workspace.

## Findings

**F1 - the peer screen prints `# Peer: undefined` for a Codex peer.**
`core/agents/_peer-message.js` prints `session.name`. A Codex session carries `sessionId`, a
file and a last turn, and no `name`. The screen should fall back to the session id.

**F2 - a Codex session that ended reads `unknown (proof: none)`.**
The ledger record is written (`source: session-end`, `state: ended`), and `_codex.js`
`observe` maps only `working` and `idle` to a proof. A session that ended is not working, and
its ledger record proves it. The record is there; the screen ignores it.

## Files

- `state-codex.txt` - the Codex peer screen, both findings visible.
- `state-pi.txt` - the pi peer screen, `working` with `proof: hook`.
- `ledger-codex.json` - the turn ledger record for the session.
- `queue-nudge.txt` - the queue command, its output and its exit status.
- `versions.txt` - `codex --version`, `rule-mcp --version`, `pi --version`.

**F3 - `rule_tool_team action=assign` writes no ledger item, so `acknowledge` has nothing to acknowledge.**
The record carries `members[0].assignment` and no `items`. The `UserPromptSubmit` hook then injects
no owed item, and `rule_tool_team action=acknowledge ids=[WS9-T9]` answers `codex-worker holds no
item WS9-T9`. Steps 7-9 of the runbook stop here. `_intercom-team.md` WS4 owns the item ledger.

Files: `team-pull.txt`.
