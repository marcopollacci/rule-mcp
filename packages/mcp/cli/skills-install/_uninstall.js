/** @module cli/skills-install/uninstall - remove the skills the installer copied */

import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { activeRoles, personaCommandName } from "../../core/review/roles/index.js";
import { agentSkillsDirs } from "./_agent-roots.js";
import { getAvailableSkills } from "./_catalog.js";

/** The catalog skill names the installer copies. */
export function catalogSkillNames() {
  return getAvailableSkills().map((skill) => skill.name);
}

/** The generated persona skill names the installer writes beside the catalog. */
export function personaSkillNames() {
  return activeRoles().map((role) => personaCommandName(role.id));
}

/** Every directory name the installer owns in a skills target. */
export function installedSkillNames() {
  return [...catalogSkillNames(), ...personaSkillNames()];
}

/**
 * Whether a directory name belongs to the server.
 *
 * The namespace is the whole `rule-` prefix, not the shapes one release happened to
 * write: the installer links the catalog as `rule-<area>` (`rule-adr`, `rule-ai`),
 * and it wrote `rule-mcp-*` and `rule-persona-*` in earlier releases. A name outside
 * the prefix (`caveman`, `compress`, `rules`) is the user's and survives.
 *
 * @param {string} name
 * @returns {boolean}
 */
export function isInstallerOwned(name) {
  return typeof name === "string" && (name === "rule" || name.startsWith("rule-"));
}

/**
 * Remove the copied skills from one target directory.
 *
 * Only the installer's namespace is removed; a skill the user wrote by hand
 * (`caveman`, `compress`) is not `rule-`, so it survives. A missing directory is
 * a no-op.
 *
 * @param {string} targetDir
 * @param {{ dryRun?: boolean }} [options]
 * @returns {string[]} the names removed, or that would be, sorted
 */
export function removeInstalledSkills(targetDir, { dryRun = false } = {}) {
  if (!existsSync(targetDir)) {
    return [];
  }

  const removed = [];

  for (const entry of readdirSync(targetDir)) {
    const path = join(targetDir, entry);

    if (!isInstallerOwned(entry) || !statSync(path).isDirectory()) {
      continue;
    }

    if (!dryRun) {
      rmSync(path, { recursive: true, force: true });
    }

    removed.push(entry);
  }

  return removed.sort();
}

/** The agent roots that read skills from a directory of their own. */
export const AGENT_SKILL_ROOTS = [".agent", ".agents", ".claude", ".codex", ".copilot", ".cursor", ".gemini", ".github"];

/**
 * The global directories an install could have written skills into.
 *
 * Every agent that reads a skills directory of its own gets a link there, so an
 * uninstall that knows only two roots leaves the other agents reading skills the
 * user asked to remove. `~/.claude` itself is one of them: an older native step
 * wrote catalog directories straight into it.
 *
 * @param {string} [home]
 * @returns {string[]}
 */
export function globalSkillsDirs(home = homedir()) {
  return [...AGENT_SKILL_ROOTS.map((root) => join(home, root, "skills")), join(home, ".claude")];
}

/**
 * Remove the installer's skills from every global root.
 *
 * This is what a full uninstall calls: the skills are files this project wrote, so
 * none of them may outlive the uninstall. The user's own skills are outside the
 * `rule-` namespace and stay.
 *
 * @param {{ home?: string, dryRun?: boolean }} [options]
 * @returns {Array<{ dir: string, removed: string[] }>} only the roots that held something
 */
export function removeGlobalSkills({ home, dryRun = false } = {}) {
  return removeInstalledSkillsFrom(globalSkillsDirs(home), { dryRun });
}

/**
 * Remove the copied skills from every given directory.
 *
 * @param {string[]} dirs
 * @param {{ dryRun?: boolean }} [options]
 * @returns {Array<{ dir: string, removed: string[] }>} only the directories that held something
 */
export function removeInstalledSkillsFrom(dirs, { dryRun = false } = {}) {
  return dirs.map((dir) => ({ dir, removed: removeInstalledSkills(dir, { dryRun }) })).filter((entry) => entry.removed.length > 0);
}

/**
 * Remove the skills the installer copied, from every global directory an install
 * could have written into (or the project's own `.agents/skills`).
 *
 * With `agents` given, the sweep stops at the central catalog and those agents'
 * own skills roots, so an agent outside the selection keeps its skills.
 *
 * @param {{ scope?: string, agents?: string[], dryRun?: boolean }} [options]
 * @returns {Array<{ dir: string, removed: string[] }>}
 */
export function skillsUninstallCommand(options = {}) {
  const scope = options.scope || "global";
  const dryRun = options.dryRun || false;
  const central = scope === "project" ? [".agents/skills"] : [join(homedir(), ".agents", "skills")];
  const dirs = scope === "project" ? central : Array.isArray(options.agents) ? [...central, ...agentSkillsDirs(options.agents)] : globalSkillsDirs();
  const results = removeInstalledSkillsFrom(dirs, { dryRun });
  const total = results.reduce((sum, entry) => sum + entry.removed.length, 0);

  if (total === 0) {
    process.stdout.write("No copied skills found. Nothing removed.\n");

    return results;
  }

  for (const { dir, removed } of results) {
    process.stdout.write(`  ${dryRun ? "[dry-run] " : ""}${removed.length} skill(s) ${dryRun ? "would be removed" : "removed"} from ${dir}\n`);
  }

  process.stdout.write(`${dryRun ? "Would remove" : "Removed"} ${total} skill(s).\n`);

  return results;
}
