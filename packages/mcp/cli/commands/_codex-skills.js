/** @module cli/commands/codex-skills - Codex command visibility and prompt migration */

import { existsSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { commandNames } from "../../core/agents/commands/index.js";
import { installedSkillNames } from "../skills-install/_uninstall.js";
import { atomicWrite, readText } from "../installers/_paths.js";
import { isRuleCommandEntry } from "./_targets-stale.js";

const START = "# rule-mcp-codex-skills";
const END = "# /rule-mcp-codex-skills";
const MANAGED = /\n# rule-mcp-codex-skills\n[\s\S]*?# \/rule-mcp-codex-skills\n?/g;

/** Remove only the visibility entries this installer owns. */
export const removeCodexSkillConfig = (current) => current.replaceAll(MANAGED, "");

/** Hide catalog skills by name and legacy command copies by path, in Codex only. */
export function codexSkillConfig(current, home = homedir()) {
  const commands = commandNames();
  const names = new Set(commands);
  const hidden = installedSkillNames().filter((name) => !names.has(name));
  const blocks = hidden.map((name) => `[[skills.config]]\nname = ${JSON.stringify(name)}\nenabled = false`);
  const paths = new Set();

  // The router is also a catalog skill. Path selectors hide the catalog copy
  // without disabling the native command with the same name. The other paths
  // hide command skills installed by older releases in the shared skill root.
  for (const root of [".agents", ".codex"]) {
    for (const name of commands) {
      const path = join(home, root, "skills", name, "SKILL.md");
      paths.add(path);

      if (existsSync(path)) {
        paths.add(realpathSync(path));
      }
    }
  }

  for (const path of paths) {
    blocks.push(`[[skills.config]]\npath = ${JSON.stringify(path)}\nenabled = false`);
  }

  return `${removeCodexSkillConfig(current)}\n${START}\n${blocks.join("\n\n")}\n${END}\n`;
}

/** Update Codex visibility without deleting catalog skills used by other hosts. */
export function syncCodexSkills({ dryRun = false, remove = false } = {}) {
  if (dryRun) {
    return;
  }

  const home = homedir();
  const file = join(home, ".codex", "config.toml");
  const current = readText(file);
  const content = remove ? removeCodexSkillConfig(current) : codexSkillConfig(current, home);

  if (content !== current) {
    atomicWrite({ file, content, dryRun: false });
  }

  if (remove) {
    return;
  }

  const prompts = join(home, ".codex", "prompts");

  if (!existsSync(prompts)) {
    return;
  }

  for (const entry of readdirSync(prompts)) {
    if (isRuleCommandEntry(prompts, entry)) {
      rmSync(join(prompts, entry), { recursive: true, force: true });
    }
  }
}
