# GitHub backlog: a green main, three external PRs and the TokenSave hardening issue

Status: `in-progress`
Owner: rule-mcp
Created: 2026-11-27
Reference: [`docs/plans/plan-of-plans.md`](./plan-of-plans.md)

## Context

The repository is red on `main` at `6338601f`, the three open pull requests from outside contributors have never run a workflow, and issue #20 reports ten findings in the TokenSave adapter that are only partly reproducible. This plan orders the repair so that nothing lands on a branch whose gates are already failing.

What the audit of 2026-11-27 found, in the words of the evidence:

- `main` fails three CI jobs: "Version sync", "Next semantic version from the commits" and the coverage gate. One root cause, `server.json` lost its `packages` array in `3b95e07a`, and two readers still map over it.
- `pnpm test:all` also fails locally on `packages/mcp/tools/next/__tests__/_step.test.mjs` (175 lines against a 150-line cap). CI hides it: the only job that runs the whole suite skips that check under coverage.
- The last green CI run on `main` is `90d1ce67` (2026-11-24T17:13Z). `pages.yml` waits for `ci` success, so the docs site has published nothing since.
- Pull requests #17, #18 and #19 come from forks. Every `ci` run on them ends `action_required`: the workflows wait for a maintainer approval nobody gave. All three merge cleanly, and the file sets they touch are disjoint from the 43 commits `main` gained since #17 branched.
- Issue #20's highest-severity finding, a silent successful write on a tool error, does not reproduce on TokenSave 7.17.3: a tool error exits 1 and the adapter falls back. The narrower gap it points at is real: a success path that treats an envelope with no text item as `ok: true, value: null`.

## Dependency graph

Depends on: nothing. This plan repairs gates before it opens work, so it can start on `main` as it stands.

Feeds: ADRs for the registry decision and the TokenSave envelope contract; `docs/04-install.md` takes the Windows executable note; `CONTRIBUTING.md` takes the fork-approval rule; `.github/workflows/ci.yml` takes the release dry run.

Shared files: `server.json`, `scripts/build/version/_commands.mjs`, `packages/mcp/core/tokensave/`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `CONTRIBUTING.md`.

```text
WS0 green main (blocking)
   |
   +--> WS1 land PR 17, 18, 19
   +--> WS2 fork CI and the Windows story
   +--> WS3 dependabot batches
   |
   v
WS4 TokenSave hardening --> WS5 close the loop
```

## WS0 A green main before anything else

- [x] WS0-T1 Decide the `server.json` registry contract and write it down: the registry entry names an npm package that does not exist, so either the project publishes one or the entry stops describing one. Whichever way, the two readers (`scripts/build/version/_commands.mjs:37`) and the two assertions (`scripts/__tests__/docs/rename.test.mjs:77`, `scripts/__tests__/docs/version-sync.test.mjs:72`) must agree with the file on disk, and `node scripts/build/version/index.mjs --check` must exit 0.
- [x] WS0-T2 Split `packages/mcp/tools/next/__tests__/_step.test.mjs` (175 lines) into two files. The ratchet grandfathers pre-existing offenders only, so a new entry is not the fix.
- [x] WS0-T3 Re-measure branch coverage once the two failing tests pass. 91.87% (12733/13859) against a 92% floor is 18 branches; name the files that fell rather than lowering the floor. MEASURED 2026-11-27 with `pnpm test:coverage`, the exact CI step: **92.02% (12801/13911)**, exit 0, suite green (3327 pass, 0 fail, 4 skipped). No file to name, because the floor is global and it holds. The margin is **2.88 branches**, so the next test that deletes a covered branch breaks the gate. The target stays 95% (`BRANCH_TARGET`).
- [x] WS0-T4 Confirm `pages.yml` publishes again after WS0-T1..T3, so the site stops being stale. DONE 2026-12-01: `ci` run [46619209310](https://github.com/pixu1980/rule-mcp/actions/runs/46619209310) is green on `e171d756` (all 13 jobs), so `pages.yml` stopped skipping: run [46619645416](https://github.com/pixu1980/rule-mcp/actions/runs/46619645416) built and deployed, deployment `github-pages` carries `e171d756` at 09:46:33Z, and https://pixu1980.github.io/rule-mcp/ answers 200. The site is no longer stale.

## WS1 Land the three external pull requests

WS1-T1 is blocked, and it is the kind of block a timer does not clear. The review comment went up on 2026-11-27 (issuecomment-7221439279) and asked one question: move the backslash rewrite behind `process.platform === "win32"`, or keep it content-driven. The author answers on their own schedule, so this step waits days, not minutes, and the rest of WS1 does not wait with it: #18 and #19 have their own authors and their own findings, and WS0 is entirely inside this repository.

- [x] WS1-T1 Approve the workflow run for #17 and merge it. DONE 2026-12-15: merged in `4dde7c6e`; the reproduced `serve guard prompt-submit` and Windows-set quoting now land with the author's platform guard The bug reproduces on `main`: `node bin/rule-mcp.js serve guard prompt-submit` answers "too many arguments for 'serve'", and a project install writes exactly that line. The forward-slash quoting for Windows paths is the second half and stays as reviewed. BLOCKED 2026-11-27: waiting on the author's answer to the platform-guard question; merge when it lands, not before.
  - files: `skills/rule-styleguide-a11y/references/guide-framework-mapping.md`, `scripts/__tests__/fixtures/guardrail-corpus.mjs`; failing test first: `packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; commit: `fix(skills): ws1-t1`
- [x] WS1-T2 Approve and merge #18. DONE 2026-12-15: merged in `3c384547`; the branch already names `ChangeDetectionStrategy.Eager` on v22+ Its version claims match the Angular changelog: `OnPush` default and `@Service` and the Signal Forms public API all land in 22.0.0 (2026-06-03), zoneless by default in 21.0.0. One correction before merge: on v22+ the explicit opt-out is `ChangeDetectionStrategy.Eager`, and `Default` became its alias in a later patch, so the skill should name `Eager`.
  - files: `skills/rule-styleguide-a11y/references/guide-framework-mapping.md`, `scripts/__tests__/fixtures/guardrail-corpus.mjs`; failing test first: `packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; commit: `fix(skills): ws1-t2`
- [x] WS1-T3 Approve #19, and fix two things in it first. DONE 2026-12-15: merged in `247a50dd` and corrected in `dcbb0ce4`; the fragment is deleted and both rule probes are fixed `skills/rule-styleguide-a11y/references/guide-framework-mapping.md` keeps an orphan table header and two rows of the section the PR replaced. `a11y-role-button-focusable` accepts `tabindex="-1"` as reachable, and `a11y-button-name` flags a button named only by an `<svg><title>`, which is a name in the accessibility tree.
  - files: `skills/rule-styleguide-a11y/references/guide-framework-mapping.md`, `scripts/__tests__/fixtures/guardrail-corpus.mjs`; failing test first: `packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; commit: `fix(skills): ws1-t3`
- [x] WS1-T4 Add a corpus pair for each of the two rule gaps, so the accuracy fixture fails before the fix. DONE 2026-12-15: `a11y-corpus.mjs` carries the role-button, component, descendant-label and entity pairs; follow-up noted: `MARKUP_EXTENSION` is case-sensitive, so uppercase `.HTML`/`.TSX` files are skipped (tracked here, not fixed in group A)
  - files: `skills/rule-styleguide-a11y/references/guide-framework-mapping.md`, `scripts/__tests__/fixtures/guardrail-corpus.mjs`; failing test first: `packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/guardrails/__tests__/_accuracy.test.mjs`; commit: `fix(skills): ws1-t4`

## WS2 Fork CI and the Windows story

- [x] WS2-T1 Give a fork pull request a check that runs without a maintainer click, or state in `CONTRIBUTING.md` that the first run needs approval and who gives it. DONE 2026-12-15: `CONTRIBUTING.md` states the first run needs maintainer approval (`pixu1980` per `MAINTAINERS.md`) Today the answer is neither, and three PRs sat unverified for two days.
  - files: `CONTRIBUTING.md`, `.github/workflows/ci.yml`, `packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; failing test first: `packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; commit: `ci(workflow): ws2-t1`
- [x] WS2-T2 Make the Windows limits the contributor hit a known issue, not a discovery: DONE 2026-12-15: `CONTRIBUTING.md` names `pnpm test:all` command-line limit, `--shard=i/8`, and the known over-40-minute shard `pnpm test:all` passes every test file on one command line and overruns the Windows limit, and `--shard=i/8` takes over 40 minutes on `_serve-sse-config.test.mjs`.
  - files: `CONTRIBUTING.md`, `.github/workflows/ci.yml`, `packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`, `_serve-sse-config.test.mjs`; failing test first: `_serve-sse-config.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; commit: `ci(workflow): ws2-t2`
- [x] WS2-T3 Fix the installer tests that isolate with `HOME` only. DONE 2026-12-15: CLI tests now set `USERPROFILE` beside `HOME` in `340b2187` `os.homedir()` reads `USERPROFILE` on Windows, so those tests write into the real home of whoever runs them.
  - files: `CONTRIBUTING.md`, `.github/workflows/ci.yml`, `packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; failing test first: `packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/transport/__tests__/_serve-sse-config.test.mjs`; commit: `ci(workflow): ws2-t3`

- [x] WS2-T4 Fix the `packages/mcp/core/decision/__tests__/_client.test.mjs` 20 ms timeout race: DONE 2026-12-15: widened to 250 ms timeout, 700 ms delay, 800 ms wait in `c7a0cd36` the test cancels a 120 ms fake server with a 20 ms timer, so scheduler load can fail the run. Widen the timeout/delay margin or fake the timer so the assertion is deterministic under the parallel CI gate.
  - files: `packages/mcp/core/decision/__tests__/_client.test.mjs`, `packages/mcp/core/decision/_client.js`; failing test first: `packages/mcp/core/decision/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/decision/__tests__/_client.test.mjs`; commit: `test(decision): stabilize the client timeout test`

## WS3 Dependabot

- [x] WS3-T1 Merge #12, #13, #15 and #16 on green CI. Each keeps the 40-hex pin with its version comment, so `action-pins` still passes. DONE 2026-11-27: #12 `929041b6` (pnpm/action-setup 6.1.1), #16 `14b19bff` (scorecard-action 2.5.0), #13 `e022a077` (deploy-pages 5.0.1), #15 `3e17f4c6` (zizmor-action 0.8.1), all by rebase. The run on `3e17f4c6` proves the bumps: `test` on ubuntu, macOS and Windows all pass, and `Workflow audit` runs zizmor 0.8.1 clean; the only failures are the three WS0 ones, unchanged in name. #13 and #15 needed the `workflow` token scope on the merge endpoint.
- [x] WS3-T2 Merge #14 only after a dry run of `release.yml`: `download-artifact` moves four majors, to ESM, with digest mismatches failing the run and no automatic unzip. No pull request can exercise that file, because it runs on a tag. DONE 2026-12-05: the dry run could not exist - the version sync step requires the tag to equal the manifest version and `v0.2.1` is already released - so the path was proven in layers instead ([`_dependency-sweep-closeout.md`](_dependency-sweep-closeout.md) WS4, ADR 255). `#14` reached `main` through the sweep (`edb63444`), not through a merge: ci on that commit is 13/13 green, Pages build and deploy are green with `upload-pages-artifact 5.0.0` and `configure-pages 6.0.0`, the build and verify steps ran on the real tree locally (tarball, `SHA256SUMS` OK, from-scratch install, `docs:build` 24 pages, `--version` 0.2.1, 109 tools), and both actions were read at their pins (`upload-artifact` archives by default, `download-artifact` decompresses by content type with `digest-mismatch: error`). Dependabot closed the pull request itself once the pin landed. WS4-T4 of the closeout plan keeps the tag observation open.
- [x] WS3-T3 Decide the successor question `pnpm/action-setup` v6 raises in its own release notes: the action now points users at `pnpm/setup`. Record the answer with the version, not after a break. ANSWERED 2026-12-05: stay on `pnpm/action-setup@v6.1.1` (published 2026-11-03). `pnpm/setup@v3.2.0` (published 2026-11-12, 176 stars, active) merges pnpm and the runtime into one step, so adopting it would replace `pnpm/action-setup` and `actions/setup-node` together and re-open the caching semantics this sweep just audited in setup-node 7.2.0 (`package-manager-cache`, `cache: pnpm`). Revisit when `pnpm/setup` reaches v4 or `pnpm/action-setup` publishes a v7 that redirects on its own.

## WS4 TokenSave hardening, from issue #20

- [x] WS4-T1 Make the envelope honest. DONE 2026-12-15: PR #21 (`751fa857`) adds `decodeToolResponse`; missing text, `isError` and negative tool payloads are unavailable `parseToolEnvelope` returns `null` for any envelope without a text item and `callTool` reports that as `ok: true`, so `applyEdit` can answer `source: "tokensave"` for a write that never happened. Treat an absent text item and an `isError` envelope as unavailable, and let the filesystem fallback do the write.
  - files: `packages/mcp/core/tokensave/`, `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; failing test first: `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/tokensave/__tests__/_client.test.mjs`; commit: `fix(tokensave): ws4-t1`
- [x] WS4-T2 Replace `findTokensave`'s `execFileSync("command", ..., { shell: "/bin/sh" })` with a platform-independent lookup, and resolve the `.cmd` shim the same way for every `callTool` call. DONE 2026-12-15: `_bin.js` finds native and `.cmd` shims via PATH/PATHEXT; `callTool`, `callToolSync`, `syncIndex`, `tokensaveGain` and `findTokensave` share the resolver The current probe reports "not installed" on a Windows box where `tokensave` is on `PATH`.
  - files: `packages/mcp/core/tokensave/`, `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; failing test first: `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/tokensave/__tests__/_client.test.mjs`; commit: `fix(tokensave): ws4-t2`
- [x] WS4-T3 Drop the TokenSave `config` path in `_deps.js` instead of optimizing it. DONE 2026-12-15: PR #21 reads `package.json` directly and drops `config` from the surface map `readManifest` already reads the same `package.json` in one call, so four subprocess spawns buy nothing over one `readFileSync`.
  - files: `packages/mcp/core/tokensave/`, `packages/mcp/core/tokensave/__tests__/_client.test.mjs`, `_deps.js`, `package.json`; failing test first: `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/tokensave/__tests__/_client.test.mjs`; commit: `fix(tokensave): ws4-t3`
- [x] WS4-T4 Move the blocking calls off the MCP handler paths only. DONE 2026-12-15: PR #21 moved graph reads, edits and sync to async; the remaining MCP paths (project check, handoff sources, ADR record, stats ledger, file-tree scan) now await async variants; CLI sync paths stay synchronous `callToolSync` and the 120-second `syncIndex` block the event loop, and every tool call answers on that loop; the CLI paths that are synchronous today can stay synchronous.
  - files: `packages/mcp/core/tokensave/`, `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; failing test first: `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/tokensave/__tests__/_client.test.mjs`; commit: `fix(tokensave): ws4-t4`
- [x] WS4-T5 Replace `SUPPORTED_MAJOR = 7` with capability detection, and read the active branch from authoritative metadata instead of the newest `last_synced_at`. DONE 2026-12-15: PR #21 removes the major gate, classifies unsupported tools, and uses public status for version, branch and freshness
  - files: `packages/mcp/core/tokensave/`, `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; failing test first: `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/tokensave/__tests__/_client.test.mjs`; commit: `fix(tokensave): ws4-t5`
- [x] WS4-T6 Add one end-to-end job against a pinned TokenSave release. DONE 2026-12-15: `.github/workflows/tokensave.yml` pins v7.19.1, verifies SHA-256, tests Linux/macOS/Windows, and runs only on MCP changes or manual dispatch (cost decision in ADR 271) Gate it on the cost decision: it is the only item here that needs a network install in CI.
  - files: `packages/mcp/core/tokensave/`, `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; failing test first: `packages/mcp/core/tokensave/__tests__/_client.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/tokensave/__tests__/_client.test.mjs`; commit: `fix(tokensave): ws4-t6`

## WS6 The prose protector

- [x] WS6-T1 Fix `core/text/fingerprint/_rewrite-line.js:cleanLine`, which cannot protect a nested template literal: `` `web http://localhost:${ports.web}${ports.api ? `api ${ports.api}` : ""}` `` loses its tail, and the placeholder it emits survives into the output. `scripts/case-studies/index.mjs` is the file in this repository that reproduces it, and the prose pass now refuses to write a file whose result still carries a placeholder (ADR 257), so it is loud rather than silent. The fix is the protector, not another guard. DONE 2026-12-15: a nested-aware scanner protects the whole template and `_fingerprint.test.mjs` plus the former leak test pin it
  - files: `packages/mcp/core/text/fingerprint/_rewrite-line.js`, `scripts/case-studies/index.mjs`, `packages/mcp/core/text/fingerprint/__tests__/_fingerprint.test.mjs`; failing test first: `packages/mcp/core/text/fingerprint/__tests__/_fingerprint.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test packages/mcp/core/text/fingerprint/__tests__/_fingerprint.test.mjs`; commit: `fix(prose): ws6-t1`

## WS5 Close the loop

- [x] WS5-T1 Record the two decisions this plan forces as ADRs: DONE 2026-12-15: ADR 270 records the server.json registry contract and ADR 271 records the TokenSave envelope and async contract the `server.json` registry contract (WS0-T1) and the TokenSave envelope contract (WS4-T1).
  - files: `docs/adr/`, `CHANGELOG.md`, `package.json`, `server.json`; failing test first: `scripts/__tests__/docs/changelog.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/changelog.test.mjs`; commit: `docs(decision): ws5-t1`
- [x] WS5-T2 Add a local command that runs every CI job, so a red `main` is visible before the push rather than after it. DONE 2026-12-05: `pnpm verify` runs ten gates in about thirty-five seconds (version sync, census, prettier, eslint, quick suite, audit, next version, changelog check, box rectangles, zizmor) and `pnpm verify:full` adds the coverage gate. `scripts/__tests__/ci/verify.test.mjs` reads `.github/workflows/ci.yml` and fails when a job has neither a step nor a stated reason: `secrets` and `commit-lint` are the two named, both covered by their own git hook. It was opened because a stale CHANGELOG and a ragged box each cost a push in the same session; see ADR 257.
- [x] WS5-T3 Refresh the CHANGELOG and the version once `main` is green and the three PRs are in. DONE 2026-12-15: `pnpm release` refreshes the changelog and stamps 0.3.1 in the group A release commit (WS7-T1)
  - files: `docs/adr/`, `CHANGELOG.md`, `package.json`; failing test first: `scripts/__tests__/docs/changelog.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/changelog.test.mjs`; commit: `docs(decision): ws5-t3`

## WS7 Release the backlog group

- [x] WS7-T1 Run `pnpm release --dry-run`, then `pnpm release` for group A (github backlog, flaky decision client fix and TokenSave hardening). Record the tag, release commit and CI run ids, and stop before the next group. DONE 2026-12-15: first cut v0.3.1 at `efdb965e`; its Linux coverage gate fell to 91.97%, so the dead scanner copy and branch tests landed and v0.3.2 released at `eb03f8fa` (Release run 49629383544 success, ci run 49629383340 success, Scorecard 49629383245 success). Local gates: `pnpm census:check` current, `pnpm lint` 0 errors, `pnpm test:coverage` 92.17% branches (14752/16004), `node --import ./scripts/alias-hook.mjs scripts/ci/run-tests/index.mjs all` 3841 tests / 3837 pass / 4 skipped; group B not started.
  - files: `package.json`, `CHANGELOG.md`, `docs/handoff/`; failing test first: none (release gate: `pnpm release --dry-run` must show the expected version and no refusals); gate: `pnpm release --dry-run`, then `pnpm release` and `node scripts/ci/run-tests/index.mjs all`; commit: `chore(release): vX.Y.Z`

## Acceptance

`main` and `pnpm test:all` are both green on the same commit, the docs site publishes from it, and a fork pull request shows a completed check instead of `action_required`. #17, #18 and #19 are merged with the corrections above. The remaining TokenSave items are either merged or refused in an ADR with the reason recorded.
