/** Codex native command migration and catalog visibility, with an isolated home. */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-codex-skills-"));

process.env.HOME = home;

process.env.USERPROFILE = home;
const { syncCommandTargets } = await import("../_targets-sync.js");
const { commandNames } = await import("../../../core/agents/commands/index.js");
const { getAvailableSkills } = await import("../../skills-install/_catalog.js");
const { installCodex } = await import("../../installers/_agents-cli.js");
const { uninstallCodex } = await import("../../installers/_uninstall-clis.js");
const config = join(home, ".codex", "config.toml");
const native = join(home, ".codex", "skills", "rule-commands");
const original = 'model = "custom-model"\n\n[[skills.config]]\nname = "personal-skill"\nenabled = false\n';

test.beforeEach(() => {
  for (const entry of readdirSync(home)) {
    rmSync(join(home, entry), { recursive: true, force: true });
  }

  mkdirSync(dirname(config), { recursive: true });
  writeFileSync(config, original);
});
test.after(() => rmSync(home, { recursive: true, force: true }));

/** Apply Codex's documented last-matching-selector rule to the generated entries. */
function enabled(name, path) {
  let value = true;

  for (const block of readFileSync(config, "utf8").split("[[skills.config]]").slice(1)) {
    const selector = block.match(/^(name|path) = (".*")$/m);
    const state = block.match(/^enabled = (true|false)$/m);

    if (selector && state && JSON.parse(selector[2]) === (selector[1] === "name" ? name : path)) {
      value = state[1] === "true";
    }
  }

  return value;
}

test("sync installs native commands and hides every catalog family in Codex", () => {
  const source = join(home, "source", "rule");

  mkdirSync(source, { recursive: true });
  writeFileSync(join(source, "SKILL.md"), "original catalog content\n");

  for (const root of [".agents", ".codex"]) {
    const skills = join(home, root, "skills");

    mkdirSync(skills, { recursive: true });
    symlinkSync(source, join(skills, "rule"), "dir");
  }

  syncCommandTargets({ agent: "codex" });
  assert.deepEqual(readdirSync(native).sort(), commandNames().sort());

  for (const name of commandNames()) {
    const path = join(native, name, "SKILL.md");
    const content = readFileSync(path, "utf8");

    assert.ok(content.includes(`name: ${name}\n`));
    assert.doesNotMatch(content, /\$ARGUMENTS/);
    assert.equal(enabled(name, path), true, `${name} remains available`);
    assert.equal(enabled(name, join(home, ".agents", "skills", name, "SKILL.md")), false, "legacy command copies stay hidden");
  }

  for (const skill of getAvailableSkills()) {
    for (const root of [".agents", ".codex"]) {
      assert.equal(enabled(skill.displayName, join(home, root, "skills", skill.name, "SKILL.md")), false, `${skill.name} is hidden in Codex`);
    }
  }

  assert.equal(readFileSync(join(source, "SKILL.md"), "utf8"), "original catalog content\n", "catalog symlink targets are never overwritten");
  assert.equal(enabled("rule", realpathSync(join(source, "SKILL.md"))), false, "Codex resolves catalog symlinks before matching paths");
  assert.equal(enabled("personal-skill", "/custom/SKILL.md"), false, "user settings survive");
  assert.equal(enabled("foreign-skill", "/foreign/SKILL.md"), true);
  assert.ok(readFileSync(config, "utf8").startsWith(original));
  assert.equal(existsSync(join(home, ".agents", "skills", "rule-check")), false, "other hosts receive no duplicate commands");
});

test("sync is idempotent and removes only deprecated rule prompts", () => {
  const prompts = join(home, ".codex", "prompts");

  mkdirSync(prompts, { recursive: true });
  writeFileSync(join(prompts, "rule.md"), "old router\n");
  writeFileSync(join(prompts, "rule-check.md"), "old check\n");
  writeFileSync(join(prompts, "personal.md"), "personal prompt\n");
  syncCommandTargets({ agent: "codex" });
  const first = readFileSync(config, "utf8");

  syncCommandTargets({ agent: "codex" });
  assert.equal(readFileSync(config, "utf8"), first);
  assert.deepEqual(readdirSync(prompts), ["personal.md"]);
});

test("dry run and other hosts do not change Codex configuration", () => {
  syncCommandTargets({ agent: "codex", dryRun: true });
  assert.equal(existsSync(native), false);
  assert.equal(readFileSync(config, "utf8"), original);
  syncCommandTargets({ agent: "claude" });
  assert.equal(readFileSync(config, "utf8"), original);
});

test("selected commands survive reinstall and uninstall preserves catalog and user settings", () => {
  const catalog = join(home, ".agents", "skills", "rule-ai", "SKILL.md");

  mkdirSync(dirname(catalog), { recursive: true });
  writeFileSync(catalog, "shared catalog\n");
  syncCommandTargets({ agent: "codex", only: ["rule-check"] });
  assert.deepEqual(readdirSync(native), ["rule-check"]);
  assert.equal(enabled("rule-ai", catalog), false);
  syncCommandTargets({ agent: "codex", only: ["rule-check"] });
  syncCommandTargets({ agent: "codex", remove: true, dryRun: true });
  assert.ok(existsSync(join(native, "rule-check", "SKILL.md")));
  syncCommandTargets({ agent: "codex", remove: true });
  assert.deepEqual(readdirSync(native), []);
  assert.equal(readFileSync(config, "utf8"), original);
  assert.equal(readFileSync(catalog, "utf8"), "shared catalog\n");
});

test("the server writer preserves one visibility block across a full reinstall", () => {
  installCodex({ entrypoint: "/tmp/rule.js" });
  syncCommandTargets({ agent: "codex" });
  const first = readFileSync(config, "utf8");

  installCodex({ entrypoint: "/tmp/rule.js" });
  syncCommandTargets({ agent: "codex" });
  assert.equal(readFileSync(config, "utf8"), first);
  uninstallCodex({ dryRun: false });
  const removed = readFileSync(config, "utf8");

  assert.doesNotMatch(removed, /rule-mcp-codex-skills|name = "rule-ai"|mcp_servers\.rule-mcp/);
  assert.match(removed, /name = "personal-skill"/);
});
