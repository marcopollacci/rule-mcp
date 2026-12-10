/**
 * @module cli/commands/team
 *
 * `rule-mcp team spawn` and `rule-mcp team status` (WS5-T5 and T12 of the
 * intercom team plan).
 *
 * Spawn prints or starts the roster; status prints what each record proves. Both
 * read the files the tool writes, so a person and an agent look at one screen.
 * Nothing here stops a worker: that stays with the person and the host.
 */

import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";

import { findTeamFile, readTeamFile, readTeam, teamDir } from "../../core/team/index.js";
import { activeRoles } from "../../core/review/roles/index.js";
import { itemLineFor, rowFor } from "../../core/team/_team-lines.js";
import { spawnPlan } from "../../core/team/_spawn.js";

/** The teams one repository records, newest name first. */
function teamIds(repository) {
  try {
    return readdirSync(teamDir(repository))
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.replace(/\.json$/u, ""))
      .sort();
  } catch {
    return [];
  }
}

/** The record a request names, or the only one when it names none. */
function resolveRecord(projectDir, teamId) {
  if (teamId !== undefined) {
    return { ok: true, record: readTeam(projectDir, teamId) };
  }

  const ids = teamIds(projectDir);

  return ids.length === 1
    ? { ok: true, record: readTeam(projectDir, ids[0]) }
    : { ok: false, reason: ids.length === 0 ? "no team is recorded for this repository" : `name one: ${ids.join(", ")}` };
}

/**
 * Print or start every reserved member.
 *
 * @param {{ teamId?: string, projectDir?: string, dryRun?: boolean }} options
 * @returns {number} the process exit code
 */
export function teamSpawnCommand({ teamId, projectDir = process.cwd(), dryRun = false }) {
  const resolved = resolveRecord(projectDir, teamId);

  if (!resolved.ok || !resolved.record) {
    console.error(`team spawn: ${resolved.reason ?? "the record cannot be read"}`);

    return 1;
  }

  const roster = findTeamFile(projectDir);
  const loaded = roster === null ? { ok: false, problems: ["no .context/team.json"] } : readTeamFile(roster, new Set(activeRoles().map((role) => role.id)));
  const rows = new Map((loaded.ok ? (loaded.document.members ?? []) : []).map((member) => [member.name, member]));

  for (const member of resolved.record.members) {
    const plan = spawnPlan({ member, teamId: resolved.record.id, ...(rows.get(member.name)?.setup && { setup: rows.get(member.name).setup }) });

    if (!plan.ok) {
      console.error(`team spawn: ${member.name}: ${plan.reasons.join("; ")}`);

      continue;
    }

    const argv = [plan.command, ...plan.args];

    if (dryRun) {
      console.log(argv.map((part) => (/\s/u.test(part) ? JSON.stringify(part) : part)).join(" "));

      continue;
    }

    const child = spawn(plan.command, plan.args, { cwd: member.worktree ?? projectDir, detached: true, stdio: "ignore" });

    child.unref();
    console.log(`${member.name} started as pid ${child.pid}`);
  }

  return 0;
}

/**
 * Print the team screen.
 *
 * @param {{ teamId?: string, projectDir?: string }} options
 * @returns {number} the process exit code
 */
export function teamStatusCommand({ teamId, projectDir = process.cwd() }) {
  const resolved = resolveRecord(projectDir, teamId);

  if (!resolved.ok || !resolved.record) {
    console.error(`team status: ${resolved.reason ?? "the record cannot be read"}`);

    return 1;
  }

  const record = resolved.record;

  console.log(`# Team ${record.id}`);
  console.log("");
  console.log(`- lead: ${record.lead.host}:${record.lead.sessionId}`);
  console.log(`- repository: ${record.repository}`);

  for (const line of record.members.flatMap((member) => [rowFor(member), ...(member.items ?? []).map((entry) => itemLineFor(member, entry)).filter(Boolean)])) {
    console.log(line);
  }

  return 0;
}
