/**
 * The uninstall arm that keeps an opencode instructions file alive.
 *
 * `uninstallOpencode` deletes the instructions file only when nothing of the
 * user's survives the strip. A file that carries its own text must come back
 * as a rewrite, not a removal.
 */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-opencode-arms-"));
const originalHome = process.env.HOME;

process.env.HOME = home;

process.env.USERPROFILE = home;

const { uninstallOpencode } = await import("../_agents-opencode.js");
const { INSTRUCTION_BLOCKS } = await import("../_instruction.data.js");

test.after(() => {
  process.env.HOME = originalHome;
  process.env.USERPROFILE = originalHome;
  rmSync(home, { recursive: true, force: true });
});

test("an instructions file with the user's own text is rewritten, not removed", () => {
  const dir = join(home, ".config", "opencode");
  const instructionsFile = join(dir, "instructions.md");

  mkdirSync(dir, { recursive: true });
  writeFileSync(instructionsFile, `Our own note.\n\n${INSTRUCTION_BLOCKS.join("\n\n")}\n`);
  writeFileSync(join(dir, "opencode.json"), JSON.stringify({ mcp: {} }));

  const results = uninstallOpencode({ dryRun: false });
  const body = readFileSync(instructionsFile, "utf8");

  assert.equal(body, "Our own note.", "the user's text survives and the block is gone");
  assert.ok(results.includes(instructionsFile), "the rewrite is reported");
});
