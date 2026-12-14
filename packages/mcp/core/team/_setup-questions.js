/** @module core/team/setup-questions - the fields shared by the CLI and host question UI */
import { activeRoles } from "../review/roles/index.js";
import { SPAWN } from "./_spawn.js";

/** Questions for a lead and each member; repeat the member fields to add another session. */
export function teamSetupQuestions() {
  const hosts = Object.keys(SPAWN);

  return [
    { id: "leadHost", prompt: "Lead host", options: hosts, required: true },
    { id: "memberRole", prompt: "Member role", options: activeRoles().map(({ id }) => id), required: true },
    { id: "memberName", prompt: "Member name (optional)", required: false },
    { id: "memberHost", prompt: "Member host", options: hosts, required: true },
    { id: "memberIsolation", prompt: "Member isolation", options: ["worktree", "shared"], required: true },
    { id: "memberWorktree", prompt: "Existing worktree directory (worktree isolation only)" },
    { id: "memberPrefixes", prompt: "Custom writable paths, separated by commas (blank means this repository)", required: false },
  ];
}
