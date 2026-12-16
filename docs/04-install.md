# Install and uninstall

This chapter tells what the installer writes and removes. The tables come from real runs in an empty home directory.

## What setup does

`rule-mcp setup` has nine steps, and two opt-in ones. Add `--dry-run` to preview them. A dry run writes nothing.

| Step              | Result                                                                 |
| ----------------- | ---------------------------------------------------------------------- |
| Runtime home      | Creates `~/.rule-mcp/` with `state/`, `data/`, `projects/`, `config/`. |
| Launcher copy     | Copies the server to `~/.rule-mcp/launcher/<version>/` (about 80 MB).  |
| Global shim       | Writes the `rule-mcp` command in `$PNPM_HOME/bin`.                     |
| Configure agent   | Adds the MCP entry to the agent configuration.                         |
| Instruction files | Adds the rules block to the instruction file of the agent.             |
| Slash commands    | Writes the 22 rule command files.                                      |
| Global CLI        | Runs `rule-mcp --version`, `tools list`, and `doctor`.                 |
| Install manifest  | Writes `~/.rule-mcp/config/install.json`.                              |
| Health check      | Runs `rule-mcp doctor`.                                                |

Two steps run only when the run asks for them. The wizard asks on its own screens; a script sets them with a flag.

| Opt-in step       | Flag                  | Result                                                                                   |
| ----------------- | --------------------- | ---------------------------------------------------------------------------------------- |
| Shell completions | `--completions <ids>` | Writes completion scripts only when requested.                                           |
| Bundled skills    | `--skills`            | Copies catalog skills into `~/.agents/skills`. No flag or `--no-skills` leaves them out. |

Completions use the detected shell's directory. For `zsh (oh-my-zsh custom)`, files go in `$ZSH_CUSTOM/completions/_rule-mcp`. Plain zsh uses `~/.zsh/completions/_rule-mcp`. Bash uses `~/.local/share/bash-completion/completions/rule-mcp`. Fish uses `~/.config/fish/completions/rule-mcp.fish`. For oh-my-zsh, the installer prefers the custom tree. `oh-my-zsh.sh` adds it to `fpath` before `compinit` runs. The file survives oh-my-zsh updates. `--completions detect` selects the same directories; `--no-completions` writes nothing.

Codex receives native command skills in `~/.codex/skills/rule-commands/<name>/SKILL.md`. Invoke them with `$rule`, `$rule-check`, or `$rule-handoff`. The Slash commands step removes deprecated rule prompts from `~/.codex/prompts`. Managed `[[skills.config]]` entries in `~/.codex/config.toml` hide catalog skills such as `rule-ai` and `rule-backend`. Catalog files stay available to other hosts and through MCP. Uninstall removes only the managed visibility entries and command files. Restart Codex after migration to refresh its skill selector.

For a run with no prompts, use `rule-mcp setup --no-wizard --no-interactive`. Add `--agent <name>` for one agent. Claude also gets the guard hooks and the guard daemon. Add `--no-service` to skip the platform service.

## Session resume

A resumed session starts with one block. It holds the verified handoff and the step the plan orders next.

| Host        | What receives the block                                                                                                                                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code | The `SessionStart` hook answers with `additionalContext`, and that text joins the first prompt.                                                                                                                                                                                                 |
| Pi          | The `rule-mcp-resume.js` extension injects it on the first user turn of a resumed session. `display: false` lets the model read it without showing it in the transcript.                                                                                                                        |
| opencode    | Nothing. A server plugin can only call `session.prompt` or `session.synthetic`. Both admit input and wake the model. The block would cost a turn, and the model would answer it. The TUI plugin can draw a dialog but cannot seed the model context. opencode resumes by typing `/rule-handon`. |

Resume context comes from `rule-mcp resume`, which renders the same text on any host. It never throws: a slow or failing read keeps the session silent rather than blocking the first turn.

## Launcher

The launcher copy lets the command work when the clone moves. `pnpm deploy` makes the copy with its dependencies. The `rule-mcp` shim selects the target in this order:

1. The version in `~/.rule-mcp/launcher/current`, if that copy exists.
2. The clone that the install used, if it still exists.
3. If neither exists, the shim stops with exit code `127` and tells you to run `rule-mcp setup`.

`rule-mcp doctor` shows the target in use.

## Uninstall

Select the command by what you want to remove. "Yes" means that the command removes the item.

| Item                    | `uninstall` | `setup --uninstall` | `setup --uninstall --purge` |
| ----------------------- | ----------- | ------------------- | --------------------------- |
| MCP entry               | Yes         | Yes                 | Yes.                        |
| Rules block and hooks   | Yes         | Yes                 | Yes.                        |
| `install.json`          | Yes         | Yes                 | Yes.                        |
| `config/env.json`       | Yes         | No                  | Yes.                        |
| `/rule-*` command files | Yes         | Yes                 | Yes.                        |
| Launcher copy and shim  | No          | Yes                 | Yes.                        |
| `~/.rule-mcp/` data     | No          | No                  | Yes.                        |

`--keep-config` keeps the two switches files. `--no-interactive` runs with the defaults and asks nothing. The uninstall does not touch the files of your project.

Uninstall removes its own entries and does not delete agent files. For example, `~/.claude.json` stays, and it can be empty after the uninstall. It sweeps every host record's declared generated files, even when the host config no longer names the server. A file without the generated marker is left in place and named in the output.

`--purge` removes three directories: the runtime home `~/.rule-mcp/`, the legacy configuration directory `~/.config/rule-mcp/` (switches and stored model keys), and the compiled-code cache `~/.cache/rule-mcp/compile-cache`. It never removes an agent directory: hosts are swept by the uninstall itself, and `--purge` stays limited to rule-mcp state. `--keep-config` keeps the two switches files while still taking the runtime home's projects, state and data.

You can also use `./scripts/uninstall.sh`. The script calls `rule-mcp setup --uninstall`.

## Package-manager channels

Every channel runs Node 24 or newer. Below Node 24, `rule-mcp` prints one sentence and exits 1. The sentence is `rule-mcp needs Node 24.0.0 or newer; this is <version>.` The Homebrew formula depends on `node@24`, and the Linux installer checks the floor before it copies files.

The release attaches the Homebrew formula `rule-mcp.rb`, the Winget manifest `pixu1980.rule-mcp.yaml` and the Scoop manifest `rule-mcp.json`. The Homebrew tap is `pixu1980/rule-mcp`; the release asset is the same formula.

| OS      | Channel         | Command                                        | What it writes                                                                            | Remove                                                                                            |
| ------- | --------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| macOS   | Homebrew        | `brew install --formula ./rule-mcp.rb`         | `libexec/rule-mcp` and `bin/rule-mcp`; agent config and `~/.rule-mcp/config/install.json` | `brew uninstall rule-mcp`                                                                         |
| Linux   | Homebrew        | `brew install --formula ./rule-mcp.rb`         | Same Homebrew paths as macOS                                                              | `brew uninstall rule-mcp`                                                                         |
| Linux   | Release tarball | `sudo ./scripts/distribution/linux/install.sh` | `/opt/rule-mcp`, `/usr/local/bin/rule-mcp` and `~/.rule-mcp/config/install.json`          | `sudo rm -rf /opt/rule-mcp /usr/local/bin/rule-mcp` then `rule-mcp uninstall --agent all --purge` |
| Windows | Winget          | `winget install --id pixu1980.rule-mcp -e`     | Portable `rule-mcp` shim; agent config and `~/.rule-mcp/config/install.json`              | `winget uninstall pixu1980.rule-mcp`                                                              |
| Windows | Scoop           | `scoop install ./rule-mcp.json`                | Portable `rule-mcp` shim; no service                                                      | `scoop uninstall rule-mcp`                                                                        |

On Linux, `rule-mcp daemon install` writes the user unit `~/.config/systemd/user/rule-mcp.service`. It runs `systemctl --user daemon-reload`, enables the unit and starts it. Remove it with `rule-mcp daemon uninstall`.

Windows has no guard daemon and no launchd equivalent. `rule-mcp daemon start` remains as a foreground process. `rule-mcp daemon install` writes the Windows service when you need one.

## Install into selected projects

This command writes only into the projects that you name:

```bash
rule-mcp setup --scope project --project ~/my-project --project-config shared
```

The installer records each project in `~/.rule-mcp/state/projects.json`. `rule-mcp project add [path]` adds a project. It uses the agents and the configuration kind of the last project. `rule-mcp project remove [path]` removes the configuration and the record.

| Kind     | Entry                                           | Use                     |
| -------- | ----------------------------------------------- | ----------------------- |
| `shared` | `{ "command": "rule-mcp", "args": ["serve"] }`  | A file that you commit. |
| `local`  | The full launcher path and the machine settings | A private project file. |

A host with no private project file refuses `local`. The error is "has no local project config".

A project with Claude also gets three items at the project root. The rules block goes in `CLAUDE.md`, the commands go in `.claude/commands/`, and the hooks go in `.claude/settings.json`. A `local` install uses `.claude/settings.local.json`.

Each project also gets the git side of ADR numbering. `.githooks/post-merge` and `post-rewrite` run `rule-mcp handoff land --quiet --commit`. The `rule-mcp-index` merge driver builds `ADR.md` and `HANDOFF.md` again. A directory with no git repository skips this part.

`rule-mcp init` also installs `post-commit`, `post-merge` and `post-rewrite` hooks that run `tokensave sync`, so the code graph answers from the commit that just landed. A repository without `.tokensave/` or without the binary is left alone, and a failing sync never fails the commit.

## Docker

The `Dockerfile` builds an image that serves HTTP and SSE on port `37999`. Compose publishes the port on the loopback address only:

```bash
docker compose up -d
```

```bash
curl http://localhost:37999/health
```

CI does not build this image. There is no published image.
