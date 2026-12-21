# Run 11 - OpenCode adapter checks, 2026-12-21

Scope: runbook [`04-opencode-and-copilot.md`](../../04-opencode-and-copilot.md), OpenCode half only.
Host: `opencode v2.6.5`, server on `127.0.0.1:49374` from `~/.local/state/opencode/service.json`.

## Done

| Check                                                                    | Result                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------- |
| Adapter registry finds the service without `RULE_MCP_OPENCODE_URL`       | yes, url and password read from `service.json`      |
| `rule_tool_state peer=<title> host=opencode` on an existing repo session | `idle`, proof `hook`                                |
| Session create with the claim marker `metadata.intercom.chat`            | 200, session `ses_ws11t10pair` created              |
| Prompt with `delivery: queue`, `resume: false`                           | 200, message `msg_ws11t10pair1`                     |
| Replay the same prompt id                                                | 200 with the same message object, no second message |

## Finding F4

The prompt id must start with `msg_`. `POST /api/session/{id}/prompt` with `id: "WS9-T9"` answers
400 `Expected a string starting with "msg_".` The adapter `deliver` sends `id: item?.id` unchanged,
and the fake runtime in `_opencode.fixture.mjs` accepts any id. A real delivery through the adapter
would fail on this version.

The plan pins `opencode v2.4.5`; the machine runs `v2.6.5`. The pin and the fixture both need the
new rule.
