# 276: Distribution channels are the Homebrew formula, the Linux tarball and the Windows manifests

- **Date**: 2026-12-16
- **Status**: accepted
- **Tags**: distribution, homebrew, winget, scoop, packaging
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The project has one install route: clone the repository or unpack the release tarball. The request adds package-manager routes on macOS, Linux and Windows. Some channels need a paid developer account, a hosted service or a binary this project cannot build; those cannot ship honestly.

## Decision

In scope, all free and built from the source tarball:

1. Homebrew formula for macOS and Linux, kept in `scripts/distribution/homebrew/rule-mcp.rb` and attached as a release asset for the tap.
2. Linux direct tarball installer in `scripts/distribution/linux/install.sh`; it unpacks to `/opt/rule-mcp`, links `/usr/local/bin/rule-mcp` and writes `~/.rule-mcp/config/install.json`.
3. Winget manifest in `scripts/distribution/winget/pixu1980.rule-mcp.yaml`, refreshed from the release tarball.
4. Scoop manifest in `scripts/distribution/scoop/rule-mcp.json`, one file and one hash, no service; bucket publication waits for a bucket repository.

Refused for now:

- npm registry: no npm package exists (ADR 076 and ADR 245).
- Docker image registry: no hosted image service is maintained; the local Dockerfile stays a build recipe only.
- Distribution repositories (apt, dnf, snap, flatpak): they need hosted repositories and per-distro maintainers.
- Signed or notarized installers: Apple and Microsoft signing accounts are paid.
- Homebrew core: requires stable release history and core review; the tap formula is the route.

All four in-scope channels ship Node 24 or newer as a runtime dependency and refuse older Node with a readable sentence (ADR 277).

## Consequences

Each OS gets one documented command and one removal command in `docs/04-install.md`. The release workflow renders the manifests after the tarball exists, so a stale version or hash fails the run. The repository keeps the formula and manifests as source; the release assets carry the rendered copies.

## What would end this

A channel is added or refused; a paid or hosted service becomes acceptable; or the release tarball stops being the source asset.

## Alternatives Considered

1. Publish to npm (rejected: no package and ADR 076 keeps publication out of scope)
1. Build platform binaries (rejected: the release asset is the source tree built with pnpm)
1. Submit to all distro repositories at once (rejected: no hosted repositories or maintainers)
