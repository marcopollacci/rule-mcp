/** The skills sweep follows the agent selection: install clears unselected agents, uninstall clears the selected ones. */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-skills-sweep-"));
const previousHome = process.env.HOME;
const previousProfile = process.env.USERPROFILE;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { skillsInstallCommand } = await import("../_commands.js");
const { skillsUninstallCommand } = await import("../_uninstall.js");
const { agentSkillsDirs, unselectedAgentSkillsDirs } = await import("../_agent-roots.js");

const seed = (dir, name) => {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(join(dir, name, "SKILL.md"), `---\nname: ${name}\n---\n`);
};

test.after(() => {
  process.env.HOME = previousHome;
  if (previousProfile === undefined) {
    delete process.env.USERPROFILE;
  } else {
    process.env.USERPROFILE = previousProfile;
  }
  rmSync(home, { recursive: true, force: true });
});

test("the unselected sweep covers every agent skills root outside the selection", () => {
  const dirs = new Set(unselectedAgentSkillsDirs(["codex"]).map((dir) => dir.slice(home.length + 1)));

  assert.equal(dirs.has(".codex/skills"), false, "the selected agent keeps its skills");
  assert.equal(dirs.has(".claude/skills"), true, "Claude is swept when it is not selected");
  assert.equal(dirs.has(".gemini/skills"), true, "Gemini is swept when it is not selected");
  assert.deepEqual(agentSkillsDirs([]), [], "an agent with no skills root resolves to no directory");
});

test("skills install never writes the catalog into ~/.claude/skills", () => {
  skillsInstallCommand({ selectAll: true });

  assert.equal(existsSync(join(home, ".agents", "skills")), true, "the central skills root is written");
  assert.equal(existsSync(join(home, ".claude", "skills")), false, "Claude's skills root is untouched");
});

test("skills install sweeps rule-* from the unselected agents' roots and keeps their own skills", () => {
  const claudeSkills = join(home, ".claude", "skills");
  const codexSkills = join(home, ".codex", "skills");
  seed(claudeSkills, "rule-frontend");
  seed(claudeSkills, "rule-mcp-old");
  seed(claudeSkills, "caveman");
  seed(codexSkills, "rule-frontend");

  skillsInstallCommand({ selectAll: true, agents: ["codex"] });

  assert.equal(existsSync(join(claudeSkills, "rule-frontend")), false, "a catalog leftover is swept");
  assert.equal(existsSync(join(claudeSkills, "rule-mcp-old")), false, "an old release name is swept");
  assert.equal(existsSync(join(claudeSkills, "caveman")), true, "a hand-written skill survives");
  assert.equal(existsSync(join(codexSkills, "rule-frontend")), true, "the selected agent keeps its skills");
});

test("skills install without an agent selection sweeps nothing", () => {
  const claudeSkills = join(home, ".claude", "skills");
  seed(claudeSkills, "rule-frontend");

  skillsInstallCommand({ selectAll: true });

  assert.equal(existsSync(join(claudeSkills, "rule-frontend")), true, "a bare install is not a sweep");
});

test("skills uninstall sweeps only the agents selected for removal", () => {
  const claudeSkills = join(home, ".claude", "skills");
  const codexSkills = join(home, ".codex", "skills");
  seed(claudeSkills, "rule-frontend");
  seed(claudeSkills, "caveman");
  seed(codexSkills, "rule-frontend");

  skillsUninstallCommand({ agents: ["claude"] });

  assert.equal(existsSync(join(claudeSkills, "rule-frontend")), false, "the selected agent is swept");
  assert.equal(existsSync(join(claudeSkills, "caveman")), true, "a hand-written skill survives");
  assert.equal(existsSync(join(codexSkills, "rule-frontend")), true, "an agent outside the selection is left alone");
});
