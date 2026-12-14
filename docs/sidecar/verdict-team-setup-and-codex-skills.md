# Sidecar verdict: worktree on main 4de142c3

- Verdict: **FAIL**
- Batch: uncommitted worktree, 47 modified + 26 untracked paths (team setup plan `_team-setup-interview.md` and the Codex native-skill target change, mixed).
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
