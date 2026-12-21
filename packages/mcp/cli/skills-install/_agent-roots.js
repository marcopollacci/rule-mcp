/** @module cli/skills-install/agent-roots - the skills directory each agent reads */

import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Skills roots an agent reads on its own, relative to home.
 *
 * The shared `~/.agents/skills` catalog is not here: no agent owns it, the
 * skills step does.
 */
export const AGENT_SKILL_ROOTS = {
  claude: [".claude/skills"],
  codex: [".codex/skills"],
  copilot: [".copilot/skills"],
  cursor: [".cursor/skills"],
  gemini: [".gemini/skills"],
};

/**
 * Skills directories of the given agents, resolved against home.
 *
 * @param {string[]} agents
 * @param {string} [home]
 * @returns {string[]}
 */
export function agentSkillsDirs(agents = [], home = homedir()) {
  return agents.flatMap((agent) => (AGENT_SKILL_ROOTS[agent] ?? []).map((root) => join(home, root)));
}

/**
 * Skills directories of every agent outside the selection.
 *
 * @param {string[]} selected
 * @param {string} [home]
 * @returns {string[]}
 */
export function unselectedAgentSkillsDirs(selected = [], home = homedir()) {
  const chosen = new Set(selected);

  return agentSkillsDirs(
    Object.keys(AGENT_SKILL_ROOTS).filter((agent) => !chosen.has(agent)),
    home,
  );
}
