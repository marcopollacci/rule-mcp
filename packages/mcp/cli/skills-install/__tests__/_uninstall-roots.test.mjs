/**
 * The namespace and the roots an uninstall has to reach: the server owns every
 * `rule-` directory, and each agent reads a skills directory of its own.
 */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { globalSkillsDirs, isInstallerOwned, removeInstalledSkills } from "../_uninstall.js";

const seed = (dir, name) => {
  mkdirSync(join(dir, name), { recursive: true });
  writeFileSync(join(dir, name, "SKILL.md"), `---\nname: ${name}\n---\n`);
};

test("the whole rule- namespace is the installer's, not only the shapes one release wrote", () => {
  for (const name of ["rule", "rule-adr", "rule-ai", "rule-frontend", "rule-persona-security"]) {
    assert.equal(isInstallerOwned(name), true, `${name} belongs to the server`);
  }

  for (const name of ["rules", "caveman", "rulebook"]) {
    assert.equal(isInstallerOwned(name), false, `${name} is outside the namespace`);
  }
});

test("every agent skills root is uninstalled, not only the first two", () => {
  const dirs = new Set(globalSkillsDirs("/home/x").map((dir) => dir.replace("/home/x/", "")));

  for (const root of [".agent", ".agents", ".claude", ".codex", ".copilot", ".cursor", ".gemini", ".github"]) {
    assert.ok(dirs.has(`${root}/skills`), `${root}/skills is a skills root`);
  }
});

test("a whole rule-* install is removed, and the user's own skills stay", () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-skills-all-"));

  try {
    seed(dir, "rule-adr");
    seed(dir, "rule-ai");
    seed(dir, "caveman");

    assert.deepEqual(removeInstalledSkills(dir), ["rule-adr", "rule-ai"]);
    assert.equal(existsSync(join(dir, "caveman")), true, "a hand-written skill survives");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a full uninstall removes the skills from every root, and keeps a user's own", async () => {
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-skills-home-"));

  try {
    for (const root of [".agents", ".claude", ".gemini"]) {
      seed(join(home, root, "skills"), "rule-adr");
      seed(join(home, root, "skills"), "caveman");
    }

    const { removeGlobalSkills } = await import("../_uninstall.js");
    const swept = removeGlobalSkills({ home });

    assert.equal(
      swept.reduce((sum, entry) => sum + entry.removed.length, 0),
      3,
      "one skill per root, no more",
    );
    assert.equal(existsSync(join(home, ".agents", "skills", "rule-adr")), false);
    assert.equal(existsSync(join(home, ".agents", "skills", "caveman")), true, "a hand-written skill survives");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
