# Run WS4-T1 - Claude hook events, 2026-12-21

Scope: `scripts/bench/hook-events.mjs` and the Claude half of runbook
[`01-pair-pi-claude.md`](../../01-pair-pi-claude.md). Claude Code 2.1.352.

## Done

| Step                                                 | Result                                                                                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install rule-mcp into Claude Code                    | `node bin/rule-mcp.js install --agent claude --hooks --commands`: settings.json carries 14 rule-mcp references, `~/.claude/commands/rule.md` written |
| `crossSessionInbound` in `~/.claude/settings.json`   | `accept`                                                                                                                                             |
| One real session `claude -p --name peer-a`           | answered, ledger record written for session e1e36214-4480-40c1-aec9-a431d1764baa, state `ended`, `lastAssistant` "pronto", `promptId` set            |
| `rule_tool_state peer=peer-a host=claude`            | peer found by name; deliver `SendMessage`; wake `notify_when_idle` (2.1.236+); transcript path printed                                               |
| Hook events of one real turn with the spike settings | `SessionStart`, `UserPromptSubmit`, `Stop`, `SessionEnd`, in that order                                                                              |

## Finding F5

A Claude session that ended reads `unknown (proof: none)`, while the ledger record carries
`source: session-end`, `state: ended`. `_claude.js` `observe` maps only `working` and `idle`.
Same class as F2 in the Codex adapter, fixed there in `41e2bece`.

## Not done

The question of WS4-T1 stays open for the cross-session case: which hooks fire when a cross-session
message or an idle notice starts a turn. A `-p` run ends after one prompt, so no receiving session
stays alive to take a `SendMessage`. That needs two interactive `claude --settings <spike settings>`
sessions, which is the owner action in the plan.

## Files

- `state-claude-peer-a.txt` - the Claude peer screen, F5 visible.
- `hook-events.txt` - the four event rows from one real turn.
