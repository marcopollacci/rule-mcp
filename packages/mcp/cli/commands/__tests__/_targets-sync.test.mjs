/**
 * syncCommandTargets: one call covers every agent directory on the machine.
 *
 * HOME is redirected before the module loads, so every target this resolves
 * lands inside a scratch directory rather than the real agent configuration.
 */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-sync-home-"));

process.env.HOME = home;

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

/** The directory the claude target resolves to inside the scratch home. */
const claudeDir = () => resolvedTargets({ agent: "claude" })[0].dir;

test("a machine with no agent directories is reported, not failed", () => {
  const text = out(() => syncCommandTargets({ agent: "nosuchagent" }));

  assert.match(text, /no agent command directories found/, "an empty resolution says so");
});

test("a dry run reports the files it would write and writes none", () => {
  const directory = claudeDir();
  const text = out(() => syncCommandTargets({ agent: "claude", dryRun: true }));

  assert.match(text, /wrote \d+ \w+ command file/, "it counts what it would write");
  assert.match(text, /synced \d+ file\(s\) across \d+ directory/, "and closes with the totals");
  assert.equal(existsSync(directory), false, "a dry run does not even create the directory");
});

test("a real sync writes the whole command set into the target", () => {
  const directory = claudeDir();

  out(() => syncCommandTargets({ agent: "claude" }));

  const written = readdirSync(directory);
  assert.ok(written.length > 0, "the command files land");
  assert.ok(
    written.every((name) => /^rule[-.]/.test(name)),
    `every file belongs to the rule namespace: ${written.join(", ")}`,
  );
  assert.ok(written.includes("rule-persona.md"), "the persona dispatcher is part of the set");
  assert.ok(written.includes("rule.md"), "so is the root routing command");
});

test("a normal sync purges the folded persona commands", () => {
  const directory = claudeDir();

  out(() => syncCommandTargets({ agent: "claude" }));
  // A machine that ran the 57-command release still has the old files.
  writeFileSync(join(directory, "rule-persona-security-audit.md"), "an older release\n");
  writeFileSync(join(directory, "rule-persona-security-plan.md"), "an older release\n");

  out(() => syncCommandTargets({ agent: "claude" }));

  const written = readdirSync(directory);
  assert.ok(written.includes("rule-persona.md"), "the current command is there");
  assert.ok(!written.includes("rule-persona-security-audit.md"), "the old per-operation command is swept");
  assert.ok(!written.includes("rule-persona-security-plan.md"), "including the plan sibling");
});

test("remove sweeps the whole rule-mcp namespace, including names the registry dropped", () => {
  const directory = claudeDir();

  out(() => syncCommandTargets({ agent: "claude" }));
  writeFileSync(join(directory, "rule-mcp-renamed-away.md"), "a command from an older release\n");
  writeFileSync(join(directory, "keep-me.md"), "not ours\n");

  const text = out(() => syncCommandTargets({ agent: "claude", remove: true }));

  assert.match(text, /removed \d+ rule\* command file/, "the removal reports its count");
  assert.deepEqual(readdirSync(directory), ["keep-me.md"], "every rule file goes, and nothing else does");
});

test("a dry-run remove reports what it would sweep and sweeps nothing", () => {
  const directory = claudeDir();

  out(() => syncCommandTargets({ agent: "claude" }));
  const before = readdirSync(directory).length;

  const text = out(() => syncCommandTargets({ agent: "claude", remove: true, dryRun: true }));

  assert.match(text, /\[dry-run] /, "the line is marked as a preview");
  assert.equal(readdirSync(directory).length, before, "the files are still there");
});

test("the target directory is created when it does not exist yet", () => {
  const directory = claudeDir();
  rmSync(directory, { recursive: true, force: true });

  out(() => syncCommandTargets({ agent: "claude" }));

  assert.ok(readdirSync(directory).length > 0, "the sync creates the directory it writes into");
});

test("every detected agent is covered by one call", () => {
  // Two agent homes exist now, so detection must reach both in a single sync.
  mkdirSync(join(home, ".codex"), { recursive: true });
  mkdirSync(join(home, ".claude"), { recursive: true });

  const text = out(() => syncCommandTargets({ dryRun: true }));
  const detected = resolvedTargets({});

  assert.match(text, new RegExp(`across ${detected.length} directory`), "the total matches what was resolved");
});

test("a comma-separated agent list writes every named agent", () => {
  // Regression: the install plan joins selected agents with commas, which used
  // to match no target at all - a two-agent install wrote zero command files.
  const claude = claudeDir();
  const pi = resolvedTargets({ agent: "pi" })[0].dir;
  rmSync(pi, { recursive: true, force: true });

  const text = out(() => syncCommandTargets({ agent: "claude,pi" }));

  assert.match(text, /across 2 directory/, "both named agents are covered in one call");
  assert.ok(readdirSync(claude).includes("rule.md"), "claude receives the router");
  assert.ok(readdirSync(pi).includes("rule.md"), "pi receives the router too");
  assert.ok(readdirSync(pi).includes("rule-persona.md"), "and the rest of the clean set");
});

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

test("a nested skill target writes <name>/SKILL.md and remove sweeps those dirs", () => {
  mkdirSync(join(home, ".copilot"), { recursive: true });
  const skills = resolvedTargets({ agent: "copilot" })[0].dir;

  out(() => syncCommandTargets({ agent: "copilot" }));

  assert.ok(existsSync(join(skills, "rule", "SKILL.md")), "router skill lands as rule/SKILL.md");
  assert.ok(existsSync(join(skills, "rule-persona", "SKILL.md")), "the persona dispatcher nests the same way");

  writeFileSync(join(skills, "keep-me.md"), "foreign\n");
  const text = out(() => syncCommandTargets({ agent: "copilot", remove: true }));

  assert.match(text, /removed \d+ rule\* /);
  assert.equal(existsSync(join(skills, "rule")), false, "skill directories are removed");
  assert.deepEqual(readdirSync(skills), ["keep-me.md"], "non-rule entries stay");
});
