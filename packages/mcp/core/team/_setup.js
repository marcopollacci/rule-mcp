/** @module core/team/setup - shared interview, preview and confirmed team creation */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { repositoryRoot } from "../session/_repository-root.js";
import { createTeam, closeTeam } from "./_team-record.js";
import { readTeam, teamRecords } from "./_team-store.js";
import { bootstrapFor } from "./_spawn.js";
import { nativeSessionHint } from "./_native-session.js";
import { teamSetupQuestions } from "./_setup-questions.js";
import { setupProblems } from "./_setup-validation.js";

/** A bootstrap binds the member's real session; it does not start a process. */
function bootstraps(record) {
  return record.members.map((member) => ({
    member: member.name,
    text: `Call rule_tool_impersonation with role=${member.role}, session=true, projectDir=${record.repository} and your own sessionId. ${bootstrapFor({ ...member, teamId: record.id })} Use repository=${record.repository} for team calls.`,
  }));
}

/** The lead claims its reserved identity from inside its native harness. */
function leadBootstrap(record) {
  return `Lead team ${record.id}. Read your own native session id from the host context or environment. ${nativeSessionHint(record.lead.host)} Call rule_tool_team with action=join, repository=${record.repository}, teamId=${record.id}, host=${record.lead.host}, runtime=${record.lead.runtime}. Pass your native sessionId when metadata does not supply it. Omit member to bind the reserved lead.`;
}

/** Return interview questions, preview a selection, or save the confirmed roster and team. */
export function teamSetup({ repository, teamId = `team-${randomUUID()}`, lead, roles, members, confirm = false } = {}) {
  if (typeof repository !== "string" || repository.trim() === "") {
    return { ok: false, reason: "Repository is required; setup never writes into the server cwd." };
  }

  const root = repositoryRoot(resolve(repository));
  const file = join(root, ".context", "team.json");
  let roster;

  try {
    if (!statSync(root).isDirectory()) {
      return { ok: false, reason: `Repository is not a directory: ${root}` };
    }

    roster = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  } catch (error) {
    return { ok: false, reason: `Cannot read ${file}: ${error.message}` };
  }

  const existing = teamId === undefined ? null : readTeam(root, teamId);

  if (existing) {
    return members === undefined && !confirm
      ? { ok: true, phase: "existing", record: existing, leadBootstrap: leadBootstrap(existing), bootstraps: bootstraps(existing) }
      : { ok: false, reason: `Team ${teamId} already exists. Reuse it or choose a new team name; setup never overwrites a team.` };
  }

  if (members === undefined && !confirm) {
    return {
      ok: true,
      phase: "interview",
      teamId,
      repository: root,
      questions: teamSetupQuestions(),
      existingTeams: teamRecords(root).map(({ id, lead: owner }) => ({ id, lead: owner })),
      roster,
      instructions:
        "Ask through the host question UI. Use the generated teamId. Repeat member fields for each selected session. Scope defaults to this repository; ask for custom writable paths only as an optional advanced choice. Never ask for native session ids: the lead and members bind them during join. Preview all answers, then ask for confirmation before saving. Setup starts no process.",
    };
  }

  const owner = { ...lead, runtime: lead?.runtime ?? "local", sessionId: null };
  const scopes = roles ?? Object.fromEntries((members ?? []).map((member) => [member.role, ["."]]));
  const problems = setupProblems({ repository: root, teamId, lead: owner, roles: scopes, members });

  if (problems.length > 0) {
    return { ok: false, reason: problems.join("; ") };
  }

  const selected = members.map((member) => ({ ...member, ...(member.worktree && { worktree: resolve(root, member.worktree) }) }));
  const document = { ...roster, version: 1, roles: scopes, members: selected };
  const selection = { repository: root, teamId, lead: owner, roles: scopes, members: selected };

  if (!confirm) {
    return { ok: true, phase: "preview", selection, rosterFile: file, replacesRoster: roster !== null, roster: document };
  }

  const temporary = `${file}.tmp`;
  let created = false;

  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(temporary, `${JSON.stringify(document, null, 2)}\n`, "utf8");
    const record = createTeam({ repository: root, id: teamId, lead: owner, members: selected });

    created = true;
    renameSync(temporary, file);

    return { ok: true, phase: "saved", rosterFile: file, record, leadBootstrap: leadBootstrap(record), bootstraps: bootstraps(record) };
  } catch (error) {
    rmSync(temporary, { force: true });

    if (created) {
      closeTeam({ repository: root, teamId });
    }

    return { ok: false, reason: `Team setup was not saved: ${error.message}` };
  }
}
