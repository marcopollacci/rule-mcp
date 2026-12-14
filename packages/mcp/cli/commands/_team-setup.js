/** @module cli/commands/team-setup - interactive client of the shared team interview */
import { resolve } from "node:path";
import { teamSetup } from "../../core/team/_setup.js";
import { previewTeamSetup, showTeamSetup } from "./_team-setup-screen.js";

const CANCELED = Symbol("team-setup-canceled");

/** Ask the shared questions, review the roster, and save only the confirmed selection. */
export async function teamSetupCommand({ teamId, projectDir = process.cwd(), interactive = Boolean(process.stdin.isTTY), prompts, out = console.log } = {}) {
  if (!interactive) {
    out("Team setup needs an interactive terminal. In a harness, use /rule-lead with its question UI.");

    return 1;
  }

  const ui = prompts ?? (await import("@clack/prompts"));
  const repository = resolve(projectDir);
  const initial = teamSetup({ repository, ...(teamId && { teamId }) });
  const answered = (value) => {
    if (value === undefined || ui.isCancel(value)) {
      throw CANCELED;
    }

    return value;
  };
  if (!initial.ok) {
    out(initial.reason);

    return 1;
  }

  if (initial.phase === "existing") {
    showTeamSetup(initial, out);

    return 0;
  }

  const fields = new Map(initial.questions.map((question) => [question.id, question]));
  out("Choose team members, then review the roster before saving. Setup does not start agent processes.");
  const ask = async (id, initialValue) => {
    const field = fields.get(id);
    const options = { message: field.prompt, ...(initialValue !== undefined && { initialValue }) };
    const value = field.options
      ? await ui.select({ ...options, options: field.options.map((entry) => ({ value: entry, label: entry })) })
      : await ui.text({ ...options, validate: (text) => (field.required && !text?.trim() ? "An answer is required." : undefined) });

    return String(answered(value)).trim();
  };

  try {
    if (!teamId && initial.existingTeams.length > 0) {
      const choice = answered(
        await ui.select({
          message: "Reuse an existing team or create one?",
          options: [{ value: "new", label: "Create a team" }, ...initial.existingTeams.map(({ id }) => ({ value: `reuse:${id}`, label: id }))],
        }),
      );

      if (choice !== "new") {
        showTeamSetup(teamSetup({ repository, teamId: choice.slice(6) }), out);

        return 0;
      }
    }

    const selection = {
      repository,
      teamId: teamId ?? initial.teamId,
      lead: { host: await ask("leadHost"), runtime: "local" },
      roles: {},
      members: [],
    };
    const useRoster = initial.roster?.members?.length > 0 && answered(await ui.confirm({ message: "Use the existing roster?", initialValue: true }));

    if (useRoster) {
      selection.roles = initial.roster.roles;
      selection.members = initial.roster.members;
    } else {
      let more = true;

      while (more) {
        const role = await ask("memberRole");
        const host = await ask("memberHost");
        const member = {
          name: (await ask("memberName", `${role}-${host}`)) || `${role}-${host}`,
          role,
          host,
          runtime: "local",
          isolation: await ask("memberIsolation", "shared"),
        };

        if (member.isolation === "worktree") {
          member.worktree = await ask("memberWorktree");
        }

        const restrict = answered(await ui.confirm({ message: `Restrict writable paths for ${role}? Default: this repository.`, initialValue: false }));
        const prefixes = (restrict ? await ask("memberPrefixes") : ".")
          .split(",")
          .map((prefix) => prefix.trim())
          .filter(Boolean);
        selection.roles[role] = [...new Set([...(selection.roles[role] ?? []), ...(prefixes.length > 0 ? prefixes : ["."])])];
        selection.members.push(member);
        more = answered(await ui.confirm({ message: "Add another member?", initialValue: false }));
      }
    }

    const preview = teamSetup(selection);

    if (!preview.ok) {
      out(preview.reason);

      return 1;
    }

    previewTeamSetup(preview, out);

    if (!answered(await ui.confirm({ message: `Save this team and ${preview.replacesRoster ? "replace" : "write"} ${preview.rosterFile}?`, initialValue: false }))) {
      throw CANCELED;
    }

    const saved = teamSetup({ ...selection, confirm: true });

    if (!saved.ok) {
      out(saved.reason);

      return 1;
    }

    showTeamSetup(saved, out);

    return 0;
  } catch (error) {
    if (error !== CANCELED) {
      throw error;
    }

    out("Team setup canceled; nothing was saved.");

    return 1;
  }
}
