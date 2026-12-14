/** @module core/session/turn-files - where one session's turn record lives and how it is read */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { projectKey } from "rule-mcp-shared";

import { getRuntimePaths } from "../../cli/paths/index.js";
import { repositoryRoot } from "./_repository-root.js";

/** A session id reduced to what a file name accepts. */
function cleanId(sessionId) {
  return String(sessionId ?? "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]/gu, "")
    .slice(0, 64);
}

/**
 * Where one session's turn record lives.
 *
 * @param {string} [projectDir]
 * @param {string} [sessionId]
 * @returns {string}
 */
export function turnFile(projectDir, sessionId) {
  return join(getRuntimePaths().stateDir, "turns", projectKey(repositoryRoot(projectDir ?? process.cwd())), `${cleanId(sessionId)}.json`);
}

/**
 * The latest turn record for one session, or null.
 *
 * The current repository key is read first. A record written under the older
 * directory key is the fallback, so a path or worktree change loses no record.
 *
 * @param {string} [projectDir]
 * @param {string} [sessionId]
 * @returns {object|null}
 */
export function readTurn(projectDir, sessionId) {
  const cwd = projectDir ?? process.cwd();
  const dir = join(getRuntimePaths().stateDir, "turns");
  const fileFor = (key) => join(dir, key, `${cleanId(sessionId)}.json`);

  for (const key of [projectKey(repositoryRoot(cwd)), projectKey(cwd)]) {
    try {
      return JSON.parse(readFileSync(fileFor(key), "utf8"));
    } catch {
      // a missing key falls through to the next candidate
    }
  }

  return null;
}
