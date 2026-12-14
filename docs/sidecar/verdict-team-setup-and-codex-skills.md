# Sidecar verdict: worktree on main 4de142c3

- Verdict: **PASS** (round 3, 2026-12-14)
- Batch: commits `5757b8a9..69fe172d` on main (team setup, codex target, directive, cli split, format, docs, skills, deps, two fixes).
- Judge: sidecar session, persona team-lead, lenses reviewer + security.
- Date: 2026-12-14

## Blockers caused by this batch

| #   | Finding                                                                                                                                                                                                             | Evidence                                                                                                                                                                               | Fix                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| B1  | The per-prompt persona anchor is 212 chars and breaks the 120-char budget (`_session-persona.js`, `personaAnchorLine`).                                                                                             | `_ste100.test.mjs` fails `prompt must stay <= 120 chars (got 212)`; `_prompt-directive.test.mjs` T3.1 fails.                                                                           | Put `persona <role>.` back in the anchor. Keep the replace/clear text in the SessionStart directive only. |
| B2  | Census output is stale after the prompt, tool and CLI changes.                                                                                                                                                      | `pnpm census:check` exit 1: `docs/14-tools.md`, `docs/15-prompts.md`, `docs/16-instructions.md`, `docs/17-cli.md`, `docs/21-surface-map.md`, `scripts/__tests__/fixtures/census.json`. | Run `pnpm census` and commit the generated output. Do not hand-edit generated docs.                       |
| B3  | New analysis table row names two tools that do not exist.                                                                                                                                                           | `pnpm ci` step `docs-scan.mjs`: 3 stale refs, the send and deliver tool names in `docs/analysis/intercom.md`.                                                                          | Name the real tool or write "no tool".                                                                    |
| B4  | New file-size violation: `_coverage.test.mjs` grew 144 -> 154 (cap 150). The plan calls it pre-existing.                                                                                                            | `scripts/__tests__/docs/file-size-budget.test.mjs` reports `_coverage.test.mjs (154)`. Plan Validation says "two pre-existing failures" and lists three files.                         | Split the test file. Correct the plan text.                                                               |
| B5  | New pending ADR holds raw HTML.                                                                                                                                                                                     | `no-raw-html.test.mjs`: `docs/adr/_pending/expose-codex-commands-as-native-skills-and-hide-the-catalog-in-codex.md: <name>`.                                                           | Put the placeholder in a code span.                                                                       |
| B6  | No ADR for the team setup structural change.                                                                                                                                                                        | The plan is `done`, all boxes ticked, and its Decision says "Record this structural decision as an ADR at handoff". The only pending ADR is the Codex one.                             | Add the pending ADR for the setup decision, or reopen the plan.                                           |
| B7  | Compat: the Claude transcript slug changed (`slugsFor().claude` maps every non-alphanumeric to `-`), and readers try only the new slug. Old transcripts of a path with `.` or `_` are lost.                         | `_read-claude.js:15`, `_sessions.js:49` build only `slugsFor(projectDir).claude`. No old-slug fallback.                                                                                | Read the old slug (`/` -> `-`) as fallback, or migrate the folders.                                       |
| B8  | Compat: `~/.agents/skills` left the Codex `legacy` list, so the old command copies are no longer swept. The new ADR hides them through `[[skills.config]]`; the files stay on disk and stay visible to other hosts. | `_registry.data.js` legacy is now only `~/.codex/prompts`; `syncCodexSkills` removes prompts only. ADR 170 (amended) said the shared dir is swept, never written.                      | Keep the `~/.agents/skills` legacy sweep. Annotate ADR 170 as superseded in part.                         |
| B9  | Compat: state keys moved to `repositoryRoot` (`turnFile`, `teamDir`). Records written under the old key (subdirectory cwd, symlinked path, per-worktree key) are orphaned with no fallback.                         | `session/_turns.js:55`, `team/_team-store.js:17`. No old-key read.                                                                                                                     | Read the old key as fallback, or state that no records exist.                                             |
| B10 | Security: `rule_tool_team action=setup` defaults `repository` to `"."` (server process cwd) and writes `<cwd>/.context/team.json` plus a team record there.                                                         | `tools/team/_register.js` schema default; `core/team/_setup.js` `repository = process.cwd()` then `mkdirSync` and `writeFileSync`.                                                     | Make `repository` required, or resolve it from the session cwd. Never write into the server cwd.          |
| B11 | Scope: the tree mixes two features with unrelated noise.                                                                                                                                                            | `pnpm-lock.yaml` transitive bumps (`electron-to-chromium`, `lru-cache`, `node-releases`, `qs`), persona indent fixes, `skills/rule/SKILL.md` blank lines.                              | Split into separate commits: setup, codex target, lockfile, formatting.                                   |

## Round 2 verification (after the peer reported B1-B10 fixed)

Verdict stays **FAIL**. The gates are green, and two fixes open two new blockers.

### Gates re-run by the sidecar on 2026-12-14

```text
pnpm -s census:check                      -> exit 0, "the census is current"
pnpm -s lint                              -> exit 0, 48 warnings, 0 errors
node --test scripts/__tests__/docs/file-size-budget.test.mjs -> 3 pass, 0 fail
node --test _ste100.test.mjs _prompt-directive.test.mjs      -> 5 pass, 0 fail
node scripts/ci/run-tests/index.mjs all   -> exit 0, 3746 tests, 3743 pass, 0 fail, docs-scan ALL CLEAN
rule_tool_check (mode=project)            -> 6/7 pass, 1 skipped
```

### Closed

- B1: anchor back to `persona <role>.`; base prompt shortened to 118 chars with persona and flight. Pass.
- B2: census current. Pass.
- B3: docs-scan clean. Pass.
- B4: `_coverage.test.mjs` split; size gate 3/3. Pass.
- B5: placeholder in a code span. Pass.
- B6: `docs/adr/_pending/guided-team-setup-shares-one-interview-across-cli-and-tool.md` exists. Pass.
- B7: `claudeSlugsFor` reads new slug then legacy slug, dedup by path. Pass.
- B9: `readTurn` and the team store fall back to the old directory key. Pass.
- B10: `teamSetup` refuses a missing repository. Pass.

### New blockers

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                   | Evidence                                                                                                                                                                                                | Fix                                                                                                                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | B8 fix deletes a catalog skill. The restored legacy sweep, `legacyCommandEntry`, keeps any name in `COMMAND_NAMES`. `rule` is in `commandNames()` (22) and in `catalogSkillNames()` (83); overlap = `rule` only. On install it deletes `~/.agents/skills/rule` (a symlink to `skills/rule` on this machine, it exists) plus every `rule-persona-*` from the shared root other hosts scan. | `cli/commands/_targets-sync.js:13-19`; script output: `cmd count 22 has rule true; catalog count 83 has rule true; overlap rule`. The claim "catalog skills survive" is false for the only shared name. | Exclude catalog and persona skill names from the legacy sweep (`installedSkillNames()`), or skip symlinked entries. Add a test with a catalog symlink in the shared root.             |
| N2  | B10 fix breaks the shipped `/rule-lead` body. `repository: z.string().min(1)` makes the field required for every team action. `_bodies-lead.js:62,66` tells the lead to call `assign` and `verdict` with `teamId`, `caller`, `member`, `plan`, `step` and no `repository`. A lead that follows the body gets a schema error.                                                              | `tools/team/_register.js:21`; `core/agents/commands/_bodies-lead.js:62,66`. The runtime refusal in `teamSetup` already covers the write path.                                                           | Restore `.optional().default(".")` in the schema. Require `repository` only for `setup` and `create` (runtime refusal stays). Add a test that `assign` resolves without `repository`. |

### Still open

- B11: no commit yet; the worktree still holds 97 paths.
- The peer edited this verdict file during the fix round. `docs/sidecar/` is the sidecar's write path; ask before writing there.

## Round 3 verification (after the N1, N2 and B11 fixes)

Verdict: **PASS**.

```text
pnpm -s census:check                      -> exit 0
pnpm -s lint                              -> exit 0, 0 errors, 48 warnings
node scripts/ci/run-tests/index.mjs all   -> exit 0, 3748 tests, 3745 pass, 0 fail, docs-scan ALL CLEAN
rule_tool_check (mode=project)            -> 6/7 pass, 1 skipped
```

- N1 closed: `legacyCommandEntry(dir, entry, format)` skips names in `installedSkillNames()` when the format is `skill`; `_targets-sync-legacy.test.mjs` keeps a catalog `rule` symlink and sweeps the old `rule-check` copy.
- N2 closed: `repository` is optional again; `setup` and `create` refuse a missing repository at runtime (`_actions.js:27-33`).
- B11 closed: nine scoped conventional commits plus changelog refresh commits. Ratchet entry for `_targets-sync.test.mjs` dropped because the file is 149 lines; `_help-emit.js` split into four files under the cap. No threshold lowered.
- Worktree clean except this file.
- Next: hand off. Land both pending ADRs and retire the `done` plan `_team-setup-interview.md`.

## Pre-existing failures (files this batch did not touch)

- `pnpm lint`: 1 error, `cli/commands/_targets-sync.js:121` (`unicorn/prefer-continue`).
- Self-guardrails: `_targets-sync.js` (`js-blank-lines-blocks` line 43), `tools/actions/_impersonation.js` (`js-comment-no-history`).
- Ratchet: `_targets-sync.test.mjs` grew 166 -> 185; `_help-emit.js` 270 lines.
- `_content.test.mjs` (rule-backend-graphql link), `_corpus.test.mjs` (`rule` tags).
- `decision/_client.test.mjs` (timeout retry), `session/_daemon.test.mjs` (detached daemon log).
- `no-raw-html`: `docs/handoff/66-...md` `<finding-id>`, `<role>`.
- 39 `bin/rule-mcp.js guard --daemon` processes alive since 2026-12-09.

## Gate (run by the sidecar)

```text
pnpm -s census:check                      -> exit 1, stale (B2)
pnpm -s lint                              -> exit 1, 1 error (pre-existing), 48 warnings
node --test scripts/__tests__/docs/file-size-budget.test.mjs -> 2 fail (B4 + ratchet)
node scripts/ci/run-tests/index.mjs all   -> exit 1 at docs-scan step (B3)
node scripts/ci/run-tests/index.mjs installer -> exit 0, 1035 tests, 1033 pass, 0 fail
node scripts/ci/run-tests/index.mjs foundations -> exit 1, 3743 tests, 3729 pass, 11 fail
     batch-caused: _ste100.test.mjs (B1), _prompt-directive.test.mjs (B1), census-generated (B2), file-size (B4), no-raw-html (B5)
rule_tool_check (mode=project)            -> 6/7 pass, 1 skipped
git diff --check                          -> clean
```

## Commit suggestion for this file

`docs(sidecar): verify the team setup and codex skills worktree as FAIL`
