/**
 * syncCommandTargets: legacy directories and nested skill targets.
 *
 * HOME is redirected before the module loads, so every target this resolves
 * lands inside a scratch directory rather than the real agent configuration.
 */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-sync-legacy-home-"));

process.env.HOME = home;

process.env.USERPROFILE = home;

const { syncCommandTargets } = await import("../_targets-sync.js");
const { resolvedTargets } = await import("../_targets.js");

test.after(() => rmSync(home, { recursive: true, force: true }));

/** Run a command with stdout captured. */
function out(run) {
  const chunks = [];
  const write = process.stdout.write;

  process.stdout.write = (chunk) => {
    chunks.push(String(chunk));

    return true;
  };

  try {
    run();
  } finally {
    process.stdout.write = write;
  }

  return chunks.join("");
}

test("a write sweeps opencode's old command files off the directory it scans", () => {
  // A file command shadows a plugin command of the same name, so a file left in
  // `command/` would keep the plugin's names dead and its own expanded template
  // in the user turn.
  const scanned = join(home, ".config", "opencode", "command");
  const data = resolvedTargets({ agent: "opencode" })[0].dir;

  mkdirSync(scanned, { recursive: true });
  writeFileSync(join(scanned, "rule-adr.md"), "---\ndescription: old\n---\nold body\n");
  writeFileSync(join(scanned, "keep-me.md"), "not ours\n");

  const text = out(() => syncCommandTargets({ agent: "opencode" }));

  assert.equal(existsSync(join(scanned, "rule-adr.md")), false, "the old file no longer shadows the plugin command");
  assert.equal(existsSync(join(scanned, "keep-me.md")), true, "a command the user wrote stays");
  assert.ok(existsSync(join(data, "rule-adr.md")), "the body lands in the data directory");
  assert.match(text, /rule-mcp[\\/]commands/u, "the write names the directory it now uses");
});

test("the shared skill root sweeps old command copies and keeps catalog symlinks", () => {
  const shared = join(home, ".agents", "skills");
  const oldCommand = join(shared, "rule-check");

  mkdirSync(oldCommand, { recursive: true });
  writeFileSync(join(oldCommand, "SKILL.md"), "old command\n");
  symlinkSync(join(home, "catalog", "rule"), join(shared, "rule"));
  mkdirSync(join(home, "catalog", "rule"), { recursive: true });
  writeFileSync(join(home, "catalog", "rule", "SKILL.md"), "catalog\n");

  out(() => syncCommandTargets({ agent: "codex" }));

  assert.equal(existsSync(oldCommand), false, "a command copy from an older release is swept");
  assert.equal(existsSync(join(shared, "rule")), true, "the catalog skill symlink survives");
});

test("a nested skill target writes <name>/SKILL.md and remove sweeps those dirs", () => {
  mkdirSync(join(home, ".copilot"), { recursive: true });
  const skills = resolvedTargets({ agent: "copilot" })[0].dir;

  out(() => syncCommandTargets({ agent: "copilot" }));

  assert.ok(existsSync(join(skills, "rule", "SKILL.md")), "router skill lands as rule/SKILL.md");
  assert.ok(existsSync(join(skills, "rule-persona", "SKILL.md")), "the persona dispatcher nests the same way");

  writeFileSync(join(skills, "keep-me.md"), "foreign\n");
  const text = out(() => syncCommandTargets({ agent: "copilot", remove: true }));

  assert.match(text, /removed \d+ rule\* /u);
  assert.equal(existsSync(join(skills, "rule")), false, "skill directories are removed");
  assert.deepEqual(readdirSync(skills), ["keep-me.md"], "non-rule entries stay");
});
