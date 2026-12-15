/** Native Claude skill copy skips existing destinations and survives a failed copy. */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-native-skills-"));
const previousHome = process.env.HOME;
const previousProfile = process.env.USERPROFILE;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { installNativeSkills } = await import("../_native.js");

test("native copy skips an existing destination and copies a fresh skill", () => {
  const source = join(home, "source-skill");
  mkdirSync(source, { recursive: true });
  writeFileSync(join(source, "SKILL.md"), "# skill\n");
  mkdirSync(join(home, ".claude", "skills", "existing"), { recursive: true });
  installNativeSkills([
    { name: "existing", source },
    { name: "fresh", source },
  ]);
  assert.equal(existsSync(join(home, ".claude", "fresh", "SKILL.md")), true);
});

test("native copy catches a missing source without throwing", () => {
  installNativeSkills([{ name: "broken", source: join(home, "missing-source") }]);
  assert.equal(existsSync(join(home, ".claude", "skills", "broken")), false);
});

test.after(() => {
  process.env.HOME = previousHome;
  if (previousProfile === undefined) {
    delete process.env.USERPROFILE;
  } else {
    process.env.USERPROFILE = previousProfile;
  }
});
