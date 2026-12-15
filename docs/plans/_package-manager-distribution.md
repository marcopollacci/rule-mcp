# Package-manager distribution

Status: `planned`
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

- [ ] WS1-T1 Write the decision as an ADR: which channels are in scope, and which are refused with a reason. A channel that needs a paid account, a hosted service, or a binary this project cannot build stays out.
  - files: `docs/adr/`, `docs/04-install.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(adr): ws1-t1`
- [ ] WS1-T2 Name the runtime dependency. Every channel must ship Node 24 or refuse to start, and the refusal must be a sentence a user reads, not a stack trace.
  - files: `docs/adr/`, `docs/04-install.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(adr): ws1-t2`

## WS2 macOS

- [ ] WS2-T1 A Homebrew formula in a tap, pinned to the release tarball and its checksum from `scripts/SHA256SUMS`.
  - files: `scripts/distribution/homebrew/rule-mcp.rb`, `scripts/SHA256SUMS`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `feat(distribution): ws2-t1`
- [ ] WS2-T2 The formula depends on node 24 and runs `rule-mcp install` as its caveat step, so a user is not left with a binary and no agent configuration.
  - files: `scripts/distribution/homebrew/rule-mcp.rb`, `scripts/SHA256SUMS`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `feat(distribution): ws2-t2`
- [ ] WS2-T3 A test that the formula's URL and sha256 match the released asset, so a tag that forgets the tap fails here.
  - files: `scripts/distribution/homebrew/rule-mcp.rb`, `scripts/SHA256SUMS`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `feat(distribution): ws2-t3`

## WS3 Linux

- [ ] WS3-T1 Homebrew on Linux, if WS1 keeps it: the same formula, one paragraph.
  - files: `scripts/distribution/`, `docs/04-install.md`, `docs/08-release.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws3-t1`
- [ ] WS3-T2 A tarball install path for a distribution without Homebrew: unpacks to `/opt`, links the shim, and names the config file it wrote.
  - files: `scripts/distribution/`, `docs/04-install.md`, `docs/08-release.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws3-t2`
- [ ] WS3-T3 Document the systemd user unit the daemon mode needs, since `rule-mcp daemon` already writes one.
  - files: `scripts/distribution/`, `docs/04-install.md`, `docs/08-release.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws3-t3`

## WS4 Windows

- [ ] WS4-T1 Winget manifest, refreshed by the release workflow from the same tarball.
  - files: `scripts/distribution/winget/`, `scripts/distribution/scoop/`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws4-t1`
- [ ] WS4-T2 Scoop manifest, when the bucket exists: one file, one hash, no service.
  - files: `scripts/distribution/winget/`, `scripts/distribution/scoop/`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws4-t2`
- [ ] WS4-T3 Say what a Windows user loses: no guard daemon, no launchd equivalent, and the daemon mode that remains.
  - files: `scripts/distribution/winget/`, `scripts/distribution/scoop/`, `.github/workflows/release.yml`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `feat(distribution): ws4-t3`

## WS5 One route per OS

- [ ] WS5-T1 One table in `docs/04-install.md`: OS, channel, command, what it writes, and how to remove it.
  - files: `docs/04-install.md`, `docs/22-install-targets.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(install): ws5-t1`
- [ ] WS5-T2 Each channel's removal command, next to the install one.
  - files: `docs/04-install.md`, `docs/22-install-targets.md`; failing test first: `scripts/__tests__/docs/install-claims.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/docs/install-claims.test.mjs`; commit: `docs(install): ws5-t2`

## WS6 Release wiring

- [ ] WS6-T1 `release.yml` publishes the manifests after the tarball exists, not before.
  - files: `.github/workflows/release.yml`, `scripts/release/`, `release.yml`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `ci(release): ws6-t1`
- [ ] WS6-T2 A release that fails to update a manifest fails the run, so a stale version cannot ship.
  - files: `.github/workflows/release.yml`, `scripts/release/`; failing test first: `scripts/__tests__/release/workflow.test.mjs`; gate: `node --import ./scripts/alias-hook.mjs --test scripts/__tests__/release/workflow.test.mjs`; commit: `ci(release): ws6-t2`

## WS7 Release the distribution group

- [ ] WS7-T1 Run `pnpm release --dry-run`, then `pnpm release` for group C (package-manager distribution). Record the tag, release commit and CI run ids, and stop before the next group.
  - files: `package.json`, `CHANGELOG.md`, `docs/handoff/`; failing test first: none (release gate: `pnpm release --dry-run` must show the expected version and no refusals); gate: `pnpm release --dry-run`, then `pnpm release` and `node scripts/ci/run-tests/index.mjs all`; commit: `chore(release): vX.Y.Z`

## Acceptance

A user on each of the three systems installs with one command from a channel this plan names, and `rule-mcp doctor` answers after it. A channel that cannot meet that is refused in WS1 with the reason recorded.
