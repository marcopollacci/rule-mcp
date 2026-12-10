/**
 * @module core/team/team-store
 *
 * Where a team record lives and how it is written: one file under `team/` in the
 * state directory, keyed by repository and team id, written atomically so a crash
 * cannot leave half a team.
 */

import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { projectKey } from "rule-mcp-shared";

import { getRuntimePaths } from "../../cli/paths/index.js";

/** The directory that holds one repository's teams. */
export function teamDir(repository) {
  return join(getRuntimePaths().stateDir, "team", projectKey(repository));
}

/** Where one team's record lives: state directory, project key, team id. */
export function teamFile(repository, teamId) {
  return join(
    getRuntimePaths().stateDir,
    "team",
    projectKey(repository),
    `${String(teamId)
      .replaceAll(/[^a-zA-Z0-9._-]/gu, "")
      .slice(0, 64)}.json`,
  );
}

/**
 * Read one team record, or null.
 *
 * @param {string} repository
 * @param {string} teamId
 * @returns {object|null}
 */
export function readTeam(repository, teamId) {
  try {
    return JSON.parse(readFileSync(teamFile(repository, teamId), "utf8"));
  } catch {
    return null;
  }
}

/** Write one record, atomically, so a crash cannot leave half a team. */
export function writeTeam(repository, record, { now = Date.now() } = {}) {
  const file = teamFile(repository, record.id);

  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify({ ...record, updatedAt: now }, null, 2), "utf8");
  renameSync(`${file}.tmp`, file);

  return { ...record, updatedAt: now };
}

/**
 * Every team recorded for one repository.
 *
 * One reader, because three callers asking "which teams exist here" must agree on
 * the answer, including the empty case.
 *
 * @param {string} repository
 * @returns {object[]}
 */
export function teamRecords(repository) {
  let names;

  try {
    names = readdirSync(teamDir(repository));
  } catch {
    return [];
  }

  return names
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => {
      const record = readTeam(repository, name.replace(/\.json$/u, ""));

      return record === null ? [] : [record];
    });
}
