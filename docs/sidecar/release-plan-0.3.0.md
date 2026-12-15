# Sidecar release plan: v0.3.0

## Round 2: R1-R3 closed, verdict PASS (2026-12-15)

- State: `main` at `e60d9f45`, 102 commits ahead of `origin/main`, 0 behind, worktree clean, no `v0.3.0` tag.
- Derived version: **0.3.0** (minor; 232 commits since `v0.2.1`).
- R1 closed: `95c52e34 docs(analysis): record the third intercom weak-point review`.
- R2 closed: `3a83699b fix(persona)` restores `auth`, `devx`, `performance`, `simplicity`, `supply-chain` as `status: deprecated`. Each has `deprecatedBy` to an active role (`security`, `engineer`, `qa`, `architect`, `oss`). Files match `v0.2.1` except `status`, `version`, `deprecatedBy`. A test pins the five ids.
- R3 closed: `e60d9f45 test(transport)` raises the SSE startup timeout from 10 s to 30 s.

```text
pnpm -s census:check                      -> exit 0
pnpm -s lint                              -> exit 0, 0 errors, 48 warnings
node scripts/ci/run-tests/index.mjs all   -> exit 0, 3755 tests, 3752 pass, 0 fail
```

Next: `pnpm release --dry-run`, then `pnpm release`.

## Round 1 record

- State: `main` at `4c7577d2`, 93 commits ahead of `origin/main`, 0 behind.
- Derived version: **0.3.0** (minor; 223 commits since `v0.2.1`; no `!` and no `BREAKING` marker).
- Release route: `pnpm release --dry-run`, then `pnpm release` (`docs/08-release.md`). The command refuses a dirty tree, a branch other than `main`, `main` behind `origin`, or an existing tag. Then it runs `pnpm run ci`, commits `chore(release): v0.3.0`, tags, and pushes `main` and the tag atomically.
- Already done: pending ADRs 265..268 landed, plan `_team-setup-interview.md` retired as ADR 268, `_pending/` empty.

## Blockers before the dry run

| #   | Finding                                                                                                                                                                                                                                                                                                                                                    | Evidence                                                                                                                                                                                                                                                                                                                                                                 | Fix                                                                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | Dirty tree: `pnpm release` refuses while a tracked file is modified.                                                                                                                                                                                                                                                                                       | `git status`: ` M docs/analysis/intercom-weak-points.md` (+52, third review, 2026-12-15).                                                                                                                                                                                                                                                                                | Commit it as `docs(analysis): record the third intercom weak-point review`, or revert it.                                                                                                              |
| R2  | Compat blocker: five active persona ids of `v0.2.1` are deleted with no alias: `auth`, `devx`, `performance`, `simplicity`, `supply-chain`. `a11y` and `ui` are deleted too but kept as aliases in `design`. A saved session persona or a `/rule-persona <old-id>` call on those five now resolves to nothing. The release would ship it as a minor 0.3.0. | `personas/` at `v0.2.1` = 19 ids, at HEAD = 28 with 7 old ids gone; alias scan: 5 of 7 have `NO-ALIAS`. `core/review/roles/index.js:14` (present at `v0.2.1`): "`deprecated` ones disappear from the surfaces but keep their entry and their documents - deleting an id would make an old audit unattributable". Commit `7162b333` has no `!`, no BREAKING note, no ADR. | Restore the five entries as `status: deprecated` (optionally aliasing each to its merged role), or mark the breaking change in a commit and in the changelog. Do not ship 0.3.0 with silent deletions. |
| R3  | Flaky gate: `pnpm release` runs `pnpm run ci`, and the parallel run hit one timeout.                                                                                                                                                                                                                                                                       | `ci all`: 3754 tests, 3750 pass, 1 fail: `packages/mcp/transport/__tests__/_serve-sse-config.test.mjs` (`SSE server did not start` after 10 s). The same file passes alone (1 pass, 0 fail).                                                                                                                                                                             | Rerun `ci all` to green, or raise the 10 s start timeout in the test. Do not use `--no-checks`.                                                                                                        |

## Gate run by the sidecar on `4c7577d2` (with R1 applied to the tree)

```text
pnpm -s census:check                      -> exit 0
pnpm -s lint                              -> exit 0, 48 warnings
node scripts/ci/run-tests/index.mjs all   -> exit 1, 3754 tests, 3750 pass, 1 fail (R3 flake)
rule_tool_check (mode=project)            -> 6/7 pass, 1 skipped
```

## After the blockers

1. `pnpm release --dry-run` -> expect `0.3.0`, no refusals.
2. `pnpm release` -> atomic push of `main` (93 commits) and `v0.3.0`.
3. Report the tag, the commit, and the CI run ids.

## Commit suggestion for this file

`docs(sidecar): plan the 0.3.0 release with R1-R3 blockers`
