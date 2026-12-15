# Dependency sweep closeout: the tail of the 2026-12-05 bump

Status: `in-progress`
Owner: rule-mcp
Created: 2026-12-05
Reference: [`_github-backlog.md`](_github-backlog.md), [ADR 254](../adr/254-a-cooldown-exclusion-names-a-release-the-tree-resolves-and-its-publish-date-is-t.md), [ADR 255](../adr/255-the-release-path-is-proven-by-running-its-steps-locally-and-a-tag-stays-the-only.md)

## Context

Commit `edb63444` took every npm dependency, four pnpm overrides and nine GitHub Action pins to their latest release: `pnpm outdated -r` is empty, `pnpm audit` reports nothing on the whole tree, Dependabot closed its five open pull requests itself once the pins landed, and the 13 ci jobs plus the Pages build and deploy passed on that commit.

Four residues stayed behind, and a developer gate on 2026-12-05 decided each one:

- `.obsidian/` is an untracked editor directory and the only reason `prettier --check` failed. Decision: ignore it, never track it.
- `minimumReleaseAgeExclude` named four releases the lockfile no longer resolves (`eslint-plugin-unicorn@75.0.0 || 76.0.0`, `@modelcontextprotocol/inspector@2.9.0`, `globals@17.13.0`, `jsdom@31.0.0`). Decision: keep only the versions the tree resolves today; the policy is [ADR 254](../adr/254-a-cooldown-exclusion-names-a-release-the-tree-resolves-and-its-publish-date-is-t.md).
- `_github-backlog.md` WS3-T2/T3 and `oss.md` WS4-T4.1 described the Dependabot pull requests as open. Decision: tick them with the evidence.
- `release.yml` cannot run without a tag, so `download-artifact v8` and `action-gh-release v3` had a documented contract and no execution. Decision: prove every step that can run locally and keep the tag observation as the one open step; the method is [ADR 255](../adr/255-the-release-path-is-proven-by-running-its-steps-locally-and-a-tag-stays-the-only.md).

A fifth item surfaced while checking the bump: `zizmor-action v0.9.2` defaults its `version` input to `latest`, so the Workflow audit job pinned the action SHA but not the scanner it downloads.

## Dependency graph

Depends on: nothing. `edb63444` is on `main` and green on all 13 jobs.

Feeds: `_github-backlog.md` (WS3 closes), `oss.md` (WS4-T4.1 closes), ADR 254 and ADR 255.

Shared files: `pnpm-workspace.yaml`, `.gitignore`, `.github/workflows/ci.yml`, `scripts/__tests__/docs/workflow-zizmor.test.mjs`, `docs/plans/plan-of-plans.md`, `docs/plans/_github-backlog.md`, `docs/plans/oss.md`.

```text
WS1 residues ----+
WS3 scanner pin -+--> WS2 plan truth --> WS4 release proof --> WS5 decisions
```

## WS1 The residues the bump left behind

- [x] WS1-T1 Ignore `.obsidian/` in `.gitignore` next to the other editor directories, so `prettier --ignore-path .gitignore` stops reading four config files nobody edits by hand. `pnpm exec prettier --check '**/*.{js,mjs,json,md}'` is clean afterwards; before it named `.obsidian/app.json`, `appearance.json`, `core-plugins.json` and `workspace.json`.
- [x] WS1-T2 Prune `minimumReleaseAgeExclude` to the versions the lockfile resolves: drop `eslint-plugin-unicorn@75.0.0 || 76.0.0`, `@modelcontextprotocol/inspector@2.9.0`, `globals@17.13.0` and `jsdom@31.0.0`; keep `@modelcontextprotocol/sdk@1.32.2`, `@isaacs/nonrecursive-glob-match@1.1.0` and the seven lines the sweep added. `pnpm install --frozen-lockfile` resolves the same tree and the audit gate stays green, which proves the removals were sediment rather than a live exception.

## WS2 The plans tell the truth

- [x] WS2-T1 Tick `_github-backlog.md` WS3-T2 with the evidence that the artifact majors landed (`edb63444`, ci 13/13, Pages build and deploy green) and WS3-T3 with the successor answer stated instead of pending.
- [x] WS2-T2 Tick `oss.md` WS4-T4.1: the five pull requests are closed, three of them by the sweep's push and not by a merge.
- [x] WS2-T3 Register this plan in `plan-of-plans.md` (snapshot row plus the open-work checkbox), so a reader of the index can find the workstream that owns the remaining step.

## WS3 The scanner is pinned too

- [x] WS3-T1 Pin `version: "1.33.1"` in the zizmor step, because `v0.9.2` defaults the input to `latest` and a new zizmor release would turn the Workflow audit red on a commit that changed nothing.
- [x] WS3-T2 Guard it with a test that fails first: `scripts/__tests__/docs/workflow-zizmor.test.mjs` now rejects a step whose `version` is absent or not an exact `x.y.z`. It failed before the pin and passes after it.

## WS4 The release path, proven as far as a runner is not needed

- [x] WS4-T1 Run the build job's steps on the real tree: `pnpm audit:gate`, `pnpm build` (tarball `rule-mcp-0.2.1.tgz`, 4.1 MB), `sha256sum` into `SHA256SUMS`, and the cdxgen SBOM next to it.
- [x] WS4-T2 Run the verify job's steps: `sha256sum -c SHA256SUMS` reports OK, the tarball extracts into a scratch directory, `pnpm install --frozen-lockfile` succeeds from the packed workspace, `pnpm docs:build` writes 24 pages, `--version` prints 0.2.1 and `tools list` reports 109 registered tools.
- [x] WS4-T3 Read the two actions at their pins: `upload-artifact v7.0.2` archives by default (`archive: 'true'`), so `path: dist/` still yields the zip the release job downloads; `download-artifact v8.0.2` keeps `name` and `path`, defaults `skip-decompress: false` and `digest-mismatch: error`, and resolves `@actions/artifact ^6.3.1`; `action-gh-release v3.0.5` still declares `body`, `files`, `prerelease` and `generate_release_notes` on `node24`.
- [ ] WS4-T4 Observe one real tag run. The only tag that can pass the version sync step is `v<package.json version>`, and `v0.2.1` is already tagged and released, so this waits for the next release rather than for a rehearsal.
  - files: `.github/workflows/release.yml`, `scripts/release/`, `docs/plans/_dependency-sweep-closeout.md`; failing test first: `scripts/__tests__/ci/workflow-pipeline.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/ci/workflow-pipeline.test.mjs`; commit: `docs(release): ws4-t4`
- [x] WS4-T5 Report the judgment honestly: the two action binaries are never executed by this plan, and that is the recorded negative of [ADR 255](../adr/255-the-release-path-is-proven-by-running-its-steps-locally-and-a-tag-stays-the-only.md).

## WS5 The decisions

- [x] WS5-T1 [ADR 254](../adr/254-a-cooldown-exclusion-names-a-release-the-tree-resolves-and-its-publish-date-is-t.md): an exclusion is legitimate only while the tree resolves that version, and its publish date is its expiry.
- [x] WS5-T2 [ADR 255](../adr/255-the-release-path-is-proven-by-running-its-steps-locally-and-a-tag-stays-the-only.md): the release path is proven by running its steps locally, and a tag stays the only runner-level proof.

Release group: none (verification only; WS4-T4 closes after group A release).

## Acceptance

Every residue is closed with a command in this file, the plans that described the pull requests as open now carry the evidence, and a red `prettier --check` has one fewer reason to exist. The plan closes when WS4-T4 observes a tag run; until then it stays `in-progress` with exactly one open step, and it cannot become an ADR while that step is open.
