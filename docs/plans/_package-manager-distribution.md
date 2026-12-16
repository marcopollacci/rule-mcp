# Package-manager distribution

Status: `in-progress`
Owner: rule-mcp
Created: 2026-11-25
Reference: [`docs/04-install.md`](../04-install.md)

## Context

The project has one install route: clone the repository, or unpack the release tarball. ADR 245 says the release asset is the source tree built with pnpm. Nothing installs it from a package manager, so a user on macOS, Linux or Windows must find the repository first.

The request is to publish through Homebrew and the corresponding channels on Linux and Windows.

## Dependency graph

Depends on: ADR 245 (the release asset is the source tree), ADR 248 (the wizard writes every host up to its ceiling). A formula needs a stable tarball URL and a checksum, and both already exist in `scripts/build/checksums`.

Feeds: `docs/04-install.md`, `docs/08-release.md` and the release workflow. Each channel adds one install paragraph and one publish step.

Shared files: `.github/workflows/release.yml`, `scripts/release/`, `docs/04-install.md`, `docs/08-release.md`, `docs/22-install-targets.md`.

```text
WS1 decide the channels
   |
   v
WS2 macOS formula --> WS3 Linux packages --> WS4 Windows packages
   |                     |                     |
   v                     v                     v
        WS5 one documented route per OS --> WS6 release wiring
```

## WS1 Channels and the one question that gates them

- [x] WS1-T1 Write the decision as an ADR: which channels are in scope, and which are refused with a reason. DONE 2026-12-16: ADR 276 keeps Homebrew (macOS/Linux), Linux tarball installer, Winget and Scoop; refuses npm, hosted Docker, distro repositories, paid signing and Homebrew core A channel that needs a paid account, a hosted service, or a binary this project cannot build stays out.
  - files: `docs/adr/`, `docs/04-install.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(adr): ws1-t1`
- [x] WS1-T2 Name the runtime dependency. DONE 2026-12-16: ADR 277 names Node 24.0.0; bin/rule-mcp.js runs assertNodeFloor, the formula depends on node@24, the Linux script checks 24, and docs state the refusal sentence Every channel must ship Node 24 or refuse to start, and the refusal must be a sentence a user reads, not a stack trace.
  - files: `docs/adr/`, `docs/04-install.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(adr): ws1-t2`

## WS2 macOS

- [x] WS2-T1 A Homebrew formula in a tap, pinned to the release tarball and its checksum from `scripts/SHA256SUMS`. DONE 2026-12-16: scripts/distribution/homebrew/rule-mcp.rb carries the v0.4.0 release URL and real SHA-256; the formula is export-ignored and rendered per release
  - files: `scripts/distribution/homebrew/rule-mcp.rb`, `scripts/SHA256SUMS`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `feat(distribution): ws2-t1`
- [x] WS2-T2 The formula depends on node 24 and runs `rule-mcp install` as its caveat step. DONE 2026-12-16: depends_on node@24, caveats name `rule-mcp install --agent all` and `~/.rule-mcp/`, so a user is not left with a binary and no agent configuration.
  - files: `scripts/distribution/homebrew/rule-mcp.rb`, `scripts/SHA256SUMS`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `feat(distribution): ws2-t2`
- [x] WS2-T3 A test that the formula's URL and sha256 match the released asset. DONE 2026-12-16: distribution.test.mjs renders the formula from a tarball and rejects tampered hashes; the committed formula tracks the release asset hash, so a tag that forgets the tap fails here.
  - files: `scripts/distribution/homebrew/rule-mcp.rb`, `scripts/SHA256SUMS`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `feat(distribution): ws2-t3`

## WS3 Linux

- [x] WS3-T1 Homebrew on Linux, if WS1 keeps it. DONE 2026-12-16: docs/04-install.md has the Linux Homebrew row with install and removal commands: the same formula, one paragraph.
  - files: `scripts/distribution/`, `docs/04-install.md`, `docs/08-release.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws3-t1`
- [x] WS3-T2 A tarball install path for a distribution without Homebrew. DONE 2026-12-16: scripts/distribution/linux/install.sh unpacks to /opt/rule-mcp, links /usr/local/bin/rule-mcp and writes ~/.rule-mcp/config/install.json: unpacks to `/opt`, links the shim, and names the config file it wrote.
  - files: `scripts/distribution/`, `docs/04-install.md`, `docs/08-release.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws3-t2`
- [x] WS3-T3 Document the systemd user unit the daemon mode needs. DONE 2026-12-16: docs/04-install.md names ~/.config/systemd/user/rule-mcp.service and rule-mcp daemon install/uninstall, since `rule-mcp daemon` already writes one.
  - files: `scripts/distribution/`, `docs/04-install.md`, `docs/08-release.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws3-t3`

## WS4 Windows

- [x] WS4-T1 Winget manifest, refreshed by the release workflow from the same tarball. DONE 2026-12-16: scripts/distribution/winget/pixu1980.rule-mcp.yaml and the release manifests job render it from dist/
  - files: `scripts/distribution/winget/`, `scripts/distribution/scoop/`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws4-t1`
- [x] WS4-T2 Scoop manifest, when the bucket exists. DONE 2026-12-16: scripts/distribution/scoop/rule-mcp.json carries one hash and no service; docs state the bucket manifest route: one file, one hash, no service.
  - files: `scripts/distribution/winget/`, `scripts/distribution/scoop/`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws4-t2`
- [x] WS4-T3 Say what a Windows user loses. DONE 2026-12-16: docs/04-install.md states no guard daemon and no launchd equivalent, with `rule-mcp daemon start` and `daemon install`: no guard daemon, no launchd equivalent, and the daemon mode that remains.
  - files: `scripts/distribution/winget/`, `scripts/distribution/scoop/`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws4-t3`

## WS5 One route per OS

- [x] WS5-T1 One table in `docs/04-install.md`. DONE 2026-12-16: OS, channel, command, what it writes and remove are one table across five rows: OS, channel, command, what it writes, and how to remove it.
  - files: `docs/04-install.md`, `docs/22-install-targets.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(install): ws5-t1`
- [x] WS5-T2 Each channel's removal command, next to the install one. DONE 2026-12-16: each row carries its brew, winget, scoop or tarball removal command
  - files: `docs/04-install.md`, `docs/22-install-targets.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(install): ws5-t2`

## WS6 Release wiring

- [x] WS6-T1 `release.yml` publishes the manifests after the tarball exists, not before. DONE 2026-12-16: manifests job needs build and verify, renders and verifies, uploads; release job needs manifests and attaches manifests/*
  - files: `.github/workflows/release.yml`, `scripts/release/`, `release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `ci(release): ws6-t1`
- [x] WS6-T2 A release that fails to update a manifest fails the run. DONE 2026-12-16: render.mjs --verify compares every rendered manifest byte for byte and exits non-zero on any missing or stale file, so a stale version cannot ship.
  - files: `.github/workflows/release.yml`, `scripts/release/`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `ci(release): ws6-t2`

## WS7 Release the distribution group

- [x] WS7-T1 Run `pnpm release --dry-run`, then `pnpm release` for group C (package-manager distribution). Record the tag, release commit and CI run ids, and stop before the next group. DONE 2026-12-16: dry-run chose 0.5.0; the first v0.5.0 manifests job failed because the renderer treated an unchanged URL as a missing field, so fix 71d9c7a0 landed and v0.5.1 released at 7218ecf46844f3d5ef545e3fb652f6441d1645f7 (ci run 49723782057 success, Release run 49723782244 success with build, verify, manifests and release jobs green). The rendered v0.5.1 manifests were copied back to scripts/distribution and .github from the release assets. Local gates: census:check current, lint 0 errors, verify 10/10, test:coverage 92.18% branches (14859/16118), node scripts/ci/run-tests/index.mjs all 3851 tests / 3847 pass / 4 skipped. Group D not started.
  - files: `package.json`, `CHANGELOG.md`, `docs/handoff/`; failing test first: none (release gate: `pnpm release --dry-run` must show the expected version and no refusals); gate: `pnpm release --dry-run`, then `pnpm release` and `node scripts/ci/run-tests/index.mjs all`; commit: `chore(release): vX.Y.Z`

## Acceptance

A user on each of the three systems installs with one command from a channel this plan names, and `rule-mcp doctor` answers after it. A channel that cannot meet that is refused in WS1 with the reason recorded.
