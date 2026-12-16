# Uninstall completeness: no file rule-mcp wrote outlives it

Status: `in-progress`
Owner: rule-mcp
Created: 2026-11-27
Reference: [`docs/04-install.md`](../04-install.md), `docs/17-cli.md`

## Context

A `rule-mcp uninstall` leaves `~/.pi/agent/extensions/rule-mcp-help.js` and `rule-mcp-resume.js` on disk when the host config no longer names the server. The installers know every path they write; the uninstaller asks the filesystem instead, and the filesystem has already forgotten.

What the code says today:

- `cli/installers/_agents-pi.js` writes four things: the `mcp.json` entry, `prompts/rule.md`, `extensions/rule-mcp-help.js` and `extensions/rule-mcp-resume.js`. Every one of them is regenerated from a template, so none of them is user content.
- `cli/installers/_uninstall-clis.js` removes all four, and it is correct. `uninstallPi` deletes the prompt and both extensions unconditionally.
- The wizard never asks it to. `setup/_scan.js` builds the `agents` group from `configuredAgents()`, which is `detectInstalledAgents().filter((agent) => agent.configured)`, and `configured` means the config file exists **and still contains the server key** (`install/_detect.js`). One uninstall removes that key, so a second uninstall offers an empty `agents` group and the extension files have no owner left.
- `setup/_task-core.js` labels the row "remove the mcp.json entry only", which understates what `uninstallFromAgent` does: `cli/_uninstall.js` does not read the `commands` option at all.
- `--purge` is not the answer either, by design: `setup/_runtime-home.js` lists three targets, `~/.rule-mcp`, `~/.config/rule` and the compiled-code cache. No agent directory is ever in scope, so "uninstall + purge" was never a guarantee for `~/.pi`, `~/.claude` or `~/.cursor`.
- Nothing reports the leftovers after the fact. `cli/doctor/` has no extension awareness at all, so a stale extension keeps loading in the host and there is no command that says so.

On the machine that reported this, `~/.rule-mcp/state/installation-id` (2026-10-23), `state/daemon.log` (2026-10-29), `launcher/0.2.1` and 5501 project directories are all still present: the runtime home has never been purged wholesale, which is consistent with the extensions surviving a run that only cleaned the hosts it could still detect.

## Dependency graph

Depends on: nothing. It changes one installer family and one doctor section, and it touches no gate.

Feeds: `docs/17-cli.md` (the uninstall section), `docs/04-install.md` (what an uninstall does and does not cover), and the `rule-mcp doctor` output.

Shared files: `packages/mcp/cli/installers/_uninstall-clis.js`, `packages/mcp/cli/installers/hosts/`, `packages/mcp/cli/setup/_task-core.js`, `packages/mcp/cli/doctor/`, `packages/mcp/cli/_uninstall.js`.

```text
WS1 one owned-path list
   |
   v
WS2 sweep on every host --> WS3 doctor reports what the sweep would remove
   |
   v
WS4 honest labels and scope --> WS5 tests
```

## WS1 One list of the files each host receives

- [x] WS1-T1 Give every host record the list of files its installer regenerates ... DONE 2026-12-16: every host record exposes `files` from hosts/_owned.js next to `server.file` and `legacy`, including pi prompt/extensions, opencode plugin, claude command/hooks, and each native-hook host hook file
  - files: `packages/mcp/cli/installers/`, `packages/mcp/cli/installers/_agents-*.js`; failing test first: `packages/mcp/cli/installers/__tests__/_agents-ide-paths.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/installers/__tests__/_agents-ide-paths.test.mjs`; commit: `fix(install): ws1-t1`
- [x] WS1-T2 Mark each generated file in its own header ... DONE 2026-12-16: generated marker added to pi guard, command files, prompt/gemini/copilot writers; uninstallers and the sweep require the marker before removing a file
  - files: `packages/mcp/cli/installers/`, `packages/mcp/cli/installers/_agents-*.js`, `rule-mcp-help.js`; failing test first: `packages/mcp/cli/installers/__tests__/_agents-ide-paths.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/installers/__tests__/_agents-ide-paths.test.mjs`; commit: `fix(install): ws1-t2`
- [x] WS1-T3 Cover every host that receives more than its `mcp.json` entry ... DONE 2026-12-16: pi prompt/three extensions, opencode plugin, claude command and all native-hook hook files are in the record and swept
  - files: `packages/mcp/cli/installers/`, `packages/mcp/cli/installers/_agents-*.js`, `mcp.json`; failing test first: `packages/mcp/cli/installers/__tests__/_agents-ide-paths.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/installers/__tests__/_agents-ide-paths.test.mjs`; commit: `fix(install): ws1-t3`

## WS2 Remove what this project wrote, detected or not

Progress 2026-12-08: the command files are covered. `cli/commands/_targets-remove.js` removes `rule.md` and `rule-<name>.<ext>` from every declared command target (`allCommandDirs()`, detection deliberately not asked), the uninstall command calls it and reports each path, and `_targets-remove.test.mjs` pins the namespace, the dry run and the idempotent second run. Pi's extensions, opencode's plugin and the hook entries are still open.

Also found and fixed on 2026-12-08: `removeTomlBlock` stripped only `[mcp_servers.<name>]`, so a Codex config that carried only sub-tables (`[mcp_servers.<name>.tools.<tool>]`) kept the server named five times while the uninstall reported `ok`. The pattern now takes the parent and every sub-table, and `_writers-toml.test.mjs` pins it, including the `rule-mcp-other` neighbour. Left over after a full uninstall on the reporting machine: five orphaned `guard --daemon` processes with `ppid 1`, older than the uninstall; nothing owns them, so nothing stops them.

Second finding the same day: `rule-mcp uninstall --agent all` never touched the skills at all, so an install after it found 706 `rule-*` skill entries whose server was gone. The full uninstall now calls `removeGlobalSkills()` from the skills uninstall, reports each skill in its own section, and leaves the global skills alone when a single agent is uninstalled.

- [x] WS2-T1 Run the removal for every host the record declares ... DONE 2026-12-16: uninstallAgent all and scanInstallation include hosts with declared files even without a config entry; sweepHostFiles runs for every selected host
  - files: `packages/mcp/cli/_uninstall.js`, `packages/mcp/cli/installers/_uninstall-clis.js`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `fix(uninstall): ws2-t1`
- [x] WS2-T2 Keep the guarantee a sweep can break ... DONE 2026-12-16: generated and command files need the generated marker, hook entries need the hook marker, and unmarked user files survive
  - files: `packages/mcp/cli/_uninstall.js`, `packages/mcp/cli/installers/_uninstall-clis.js`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `fix(uninstall): ws2-t2`
- [x] WS2-T3 Report each swept file in the uninstall output ... DONE 2026-12-16: uninstall result carries swept/kept/verifiedAbsent and the terminal output lists full swept, kept and absent paths
  - files: `packages/mcp/cli/_uninstall.js`, `packages/mcp/cli/installers/_uninstall-clis.js`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `fix(uninstall): ws2-t3`
- [x] WS2-T4 Give the removal path one more idempotency test ... DONE 2026-12-16: the uninstall completeness test runs twice and asserts the second run is a no-op that names the file verified absent
  - files: `packages/mcp/cli/_uninstall.js`, `packages/mcp/cli/installers/_uninstall-clis.js`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `fix(uninstall): ws2-t4`

## WS3 The doctor states what is left behind

- [x] WS3-T1 Add a `doctor` row per host ... DONE 2026-12-16: hostFileReport plus Host files section list each declared file as absent, present unmarked or present marked
  - files: `packages/mcp/cli/doctor/`; failing test first: `packages/mcp/cli/doctor/__tests__/_run.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/doctor/__tests__/_run.test.mjs`; commit: `feat(doctor): ws3-t1`
- [x] WS3-T2 Leave the fix out of `doctor` ... DONE 2026-12-16: the leftover row names `rule-mcp uninstall --agent <host>` and doctor writes nothing
  - files: `packages/mcp/cli/doctor/`; failing test first: `packages/mcp/cli/doctor/__tests__/_run.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/doctor/__tests__/_run.test.mjs`; commit: `feat(doctor): ws3-t2`
- [x] WS3-T3 Say the same thing for `tokensave.ts` ... DONE 2026-12-16: doctor reports a present pi extensions/tokensave.ts with owner `tokensave uninstall --agent pi` and never removes it
  - files: `packages/mcp/cli/doctor/`; failing test first: `packages/mcp/cli/doctor/__tests__/_run.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/doctor/__tests__/_run.test.mjs`; commit: `feat(doctor): ws3-t3`

## WS4 Honest labels and an honest scope

- [x] WS4-T1 Fix `agentRemovalTask`'s detail string ... DONE 2026-12-16: detail now states that generated files are removed beside the mcp.json entry, with or without command files
  - files: `packages/mcp/cli/setup/_task-core.js`, `docs/04-install.md`, `docs/17-cli.md`, `setup/_task-core.js`; failing test first: `packages/mcp/cli/setup/__tests__/_task-core.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/setup/__tests__/_task-core.test.mjs`; commit: `docs(install): ws4-t1`
- [x] WS4-T2 State in `docs/04-install.md` what `--purge` covers ... DONE 2026-12-16: docs/04-install.md and docs/17-cli.md name the runtime home, legacy config and compile cache, and state no agent directory is purged
  - files: `packages/mcp/cli/setup/_task-core.js`, `docs/04-install.md`, `docs/17-cli.md`; failing test first: `packages/mcp/cli/setup/__tests__/_task-core.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/setup/__tests__/_task-core.test.mjs`; commit: `docs(install): ws4-t2`
- [x] WS4-T3 Decide whether `--purge` should also sweep the hosts ... DONE 2026-12-16: ADR 274 keeps purge state-only; uninstall sweeps marked host files
  - files: `packages/mcp/cli/setup/_task-core.js`, `docs/04-install.md`, `docs/17-cli.md`; failing test first: `packages/mcp/cli/setup/__tests__/_task-core.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/setup/__tests__/_task-core.test.mjs`; commit: `docs(install): ws4-t3`

## WS5 Tests

- [x] WS5-T1 A hermetic home fixture where the only surviving artifact is `extensions/rule-mcp-resume.js` ... DONE 2026-12-16: _uninstall-completeness.test.mjs proves the marked extension is swept with no config entry
  - files: `packages/mcp/cli/__tests__/`, `packages/mcp/cli/installers/__tests__/`, `packages/mcp/cli/doctor/__tests__/`, `extensions/rule-mcp-resume.js`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `test(uninstall): ws5-t1`
- [x] WS5-T2 The same fixture with a user-authored file ... DONE 2026-12-16: the unmarked extension survives and the kept output names it
  - files: `packages/mcp/cli/__tests__/`, `packages/mcp/cli/installers/__tests__/`, `packages/mcp/cli/doctor/__tests__/`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `test(uninstall): ws5-t2`
- [x] WS5-T3 A `doctor` test for the row WS3-T1 adds ... DONE 2026-12-16: the doctor test covers absent, present-marked and tokensave.ts rows
  - files: `packages/mcp/cli/__tests__/`, `packages/mcp/cli/installers/__tests__/`, `packages/mcp/cli/doctor/__tests__/`; failing test first: `packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/cli/__tests__/_cli-uninstall-purge-home-static.test.mjs`; commit: `test(uninstall): ws5-t3`

## WS6 Release the uninstall group

- [x] WS6-T1 Run `pnpm release --dry-run`, then `pnpm release` for group B (uninstall completeness). Record the tag, release commit and CI run ids, and stop before the next group. DONE 2026-12-16: dry-run selected 0.3.2 -> 0.4.0 (minor, feat(uninstall)); v0.4.0 released at f7acfd5969419735d3435029cb7e78932fb914fa (ci run 49690329244 success, Release run 49690329171 success). Local gates: pnpm census:check current, pnpm lint 0 errors, pnpm verify 10/10, pnpm test:coverage 92.17% branches (14864/16125), node scripts/ci/run-tests/index.mjs all 3846 tests / 3842 pass / 4 skipped. Group C not started.
  - files: `package.json`, `CHANGELOG.md`, `docs/handoff/`; failing test first: none (release gate: `pnpm release --dry-run` must show the expected version and no refusals); gate: `pnpm release --dry-run`, then `pnpm release` and `node scripts/ci/run-tests/index.mjs all`; commit: `chore(release): vX.Y.Z`

## Acceptance

An `rule-mcp uninstall` on a machine whose host config was already cleaned removes the prompt and every generated extension anyway, and `rule-mcp doctor` reports nothing left over. A file the project did not write is never deleted, and the docs say what `--purge` covers.
