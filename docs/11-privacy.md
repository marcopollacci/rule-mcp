# Privacy

This chapter tells what the server records, where the data is, and how to erase it.

## Summary

The server keeps all records on your machine. It has no remote telemetry channel. The transport module exists, but the constant `REMOTE_ENABLED = false` in `packages/mcp/core/telemetry/_transport.js` turns it off. To turn it on, a person must change the code. No environment variable can do this.

The server sends data nowhere. If you export a file, you control where it goes.

## Self-update

A git-clone install checks for a newer version with a quiet `git fetch` against the allowed update
remote. This is the one network channel besides a transport you enable yourself and the formatter fallback below. Only the upstream
the install trusts is fetched; `RULE_MCP_UPDATE_REMOTE` names it. The check is throttled to one
fetch per 60 seconds by default; `RULE_MCP_AUTO_UPDATE_INTERVAL_SECONDS` changes the interval, and
`0` checks on every run. `RULE_MCP_NO_AUTOUPDATE=1` turns the check off. A non-git install makes no
fetch and prints a manual update hint.

A second network channel is the formatter. Post-processing runs Prettier through `pnpx prettier`, which
can reach the npm registry when the project has no local copy. The code first looks for the project's
own `node_modules/.bin/prettier` and uses it when it exists; `pnpx` stays the fallback.

## What the server records

Telemetry is on by default and stays local. All paths are under `~/.rule-mcp/`. `RULE_MCP_HOME` moves the root. `<slug>` is the directory of the current project.

| Data                                    | Location                                | Retention                           | Off switch                  |
| --------------------------------------- | --------------------------------------- | ----------------------------------- | --------------------------- |
| Tool name, time, latency, sizes, errors | `projects/<slug>/telemetry.jsonl`       | 7 days, then daily counts           | `RULE_MCP_NO_TELEMETRY=1`   |
| Prompt text                             | The same file, field `prompt`           | 7 days                              | `RULE_MCP_NO_PROMPT_TEXT=1` |
| File paths that tools receive           | The same file, field `path`             | 7 days                              | `RULE_MCP_NO_TELEMETRY=1`   |
| Daily counts                            | `projects/<slug>/telemetry-rollup.json` | Dropped when not updated for 7 days | `RULE_MCP_NO_TELEMETRY=1`   |
| Project ID                              | `projects/<slug>/project-id`            | Until you delete it                 | `RULE_MCP_NO_TELEMETRY=1`   |
| Installation ID                         | Every event, field `installation`       | Until the state dir is deleted      | `RULE_MCP_NO_TELEMETRY=1`   |
| Usage that an agent declares            | `projects/<slug>/usage.json`            | No age limit; delete it             | Do not write it             |
| Transcript-merge ledger                 | `projects/<slug>/transcript-merge.json` | No age limit; delete it             | Do not export               |
| Exported recordings                     | `projects/<slug>/exports/*.flight`      | Newest 10, or 90 days               | Do not export               |
| Export decisions                        | `projects/<slug>/decision-cache.json`   | Until you delete them               | `RULE_MCP_NO_CACHE=1`       |
| Bearer token for SSE and HTTP           | `state/sse-token`, mode `0600`          | Until you delete it                 | None                        |
| Failed-auth lines                       | The stderr of the server process        | Your process manager decides        | None                        |

The raw log also has a size limit of 8 MiB.

The stores and their limits:

- The raw event log (`telemetry.jsonl`) is purged after 7 days, and has an 8 MiB cap. A recorded
  `path` is a 16-hex hash of the path plus `pathExt`, its lowercase extension; the file name is
  never stored.
- The daily counts (`telemetry-rollup.json`) are dropped when nothing writes them for 7 days.
  A new day writes the file again, so an active project keeps its rollup.
- The declared agent usage (`usage.json`) and the transcript-merge ledger (`transcript-merge.json`)
  have no age limit. They stay until you delete them or remove the project directory.
- Exported recordings (`exports/*.flight`) keep the newest 10 files and everything inside 90 days.

All of these files are written with mode `0600` (owner only) where the platform has POSIX modes.

The installation ID is a random value in `~/.rule-mcp/state/installation-id`. It is not derived
from the machine or the user. It groups this installation's own numbers. A reinstall creates a new
installation ID, so one log can carry more than one; `rule_tool_stats` reports the count of IDs in
the log.

Prompt text is recorded verbatim by default (telemetry level `full`). Two switches turn it off without
stopping the metrics: `RULE_MCP_NO_PROMPT_TEXT=1`, or the anonymous level, which writes
`RULE_MCP_TELEMETRY_ANONYMOUS=1` and `RULE_MCP_NO_PROMPT_TEXT=1`. With prompt text off, the
record keeps the prompt length. `RULE_MCP_NO_PROMPTS=1` is the prompt-list key only and no longer
controls the prompt text.

The server writes no recording into a repository. So a clone has no recording to ignore and no recording to commit by accident.

Read the local data with `rule-mcp stats` or `rule_tool_stats`.

## Delete agent sessions

`/rule-export` makes a `.flight` file. It keeps the log by default and does not delete agent sessions. `/rule-export cleanup` is a separate step that needs your confirmation.

- It does a hard-delete of each session outside the keep-set. The keep-set is the newest N sessions and the current session. N is `5`, and `RULE_MCP_EXPORT_KEEP_SESSIONS` changes it.
- It refuses if the current session is not known or if you did not confirm.
- It skips each unsupported agent and does not touch its files.

**Warning:** There is no undo. A confirmed cleanup permanently deletes the transcripts of the host agent.

## Share a recording

A `.flight` file holds the timeline, the KPI block, the usage, the project, and the prompts. Use the redacted form to share it. `redactFlight` in `packages/mcp/core/telemetry/flight/_redact.js` makes this form:

- It removes `prompts[].text`. The lengths stay.
- It reduces `project.dir` to its base name.
- It replaces each `path` field with a short SHA-256 hash.
- It names the file `*.redacted.flight`.

The KPI block does not change, so you can compare a redacted flight with a full one.

## Erase your data

- For one project, delete `~/.rule-mcp/projects/<slug>/`.
- For state on the machine, delete `~/.rule-mcp/state`.
- For all data, run `rule-mcp setup --uninstall --purge`. Add `--keep-config` to keep the configuration.

[Install and uninstall](./04-install.md) tells what each uninstall command removes. In the wizard, the purge is a separate screen. It shows the file count before it deletes.

The transcript cleanup covers four agents only: pi, Claude Code, Codex and OpenCode. These are the
agents this server has a transcript reader for. Transcripts of four more agents survive erasure,
because the registry in `packages/mcp/core/agents/transcripts/_registry.js` carries no reader for
them:

- GitHub Copilot CLI: `~/.copilot` keeps process logs, not per-call token usage.
- Cursor: Cursor keeps its conversation history in an application database, with no documented usage schema.
- Windsurf: Windsurf writes no per-call token usage to a readable file.
- Mistral Vibe: Vibe's session format is not verified against a published spec.

Delete those transcripts in the agent's own data directory when you need them gone.

## GDPR notes

A prompt can name people. A file path can hold a user name. This project treats both as personal data, although the server does not send them.

- **Lawful basis.** There is no remote controller. The data stays on the machine of the user.
- **Minimization.** Raw events expire after 7 days. The log and the exports have limits. The redacted form lets you share without identifying data.
- **Access and portability.** The data is JSON on your disk.

## EU AI Act notes

This server is a developer tool. It routes prompts to documentation, runs deterministic checks, and records the cost. It does no profiling and no automated decisions about people. It does no biometric or emotion inference.

## Turn it off

```sh
RULE_MCP_NO_TELEMETRY=1     # record nothing
RULE_MCP_NO_PROMPT_TEXT=1   # record metrics and the prompt length, not the prompt text
```

The server reads both at call time. Set them in the MCP configuration, and they apply to the next session.
