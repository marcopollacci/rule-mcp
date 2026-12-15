# 270: server.json names no npm package until one is published

- **Date**: 2026-12-15
- **Status**: accepted
- **Tags**: registry, packaging, server
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The MCP registry entry in `server.json` carried a `packages` array naming an npm package that does not exist. No npm package is published; the release asset is the committed source tree. Two version readers and two assertions still mapped over `packages`, so a version check failed against the real registry file.

## Decision

The registry entry describes the GitHub repository, not an npm package. `server.json` keeps `name`, `title`, `description`, `repository`, `websiteUrl` and `version`, and omits `packages` while no registry package exists. Version readers tolerate a missing array and check the top-level version. Revisit only when a package is actually published.

## Consequences

`node scripts/build/version/index.mjs --check` exits zero on the file on disk, and the registry entry no longer claims an install that returns 404. The version check covers every existing place. Publishing a package later requires adding `packages` back together with the package identity and updating the readers.

## What would end this

An npm or MCP registry package is published, or the registry schema requires a package entry for submission.

## Alternatives Considered

1. Publish a placeholder npm package (rejected: no publication in scope and a placeholder installs nothing useful)
1. Drop `server.json` from the repository (rejected: the registry entry is the public identity)
