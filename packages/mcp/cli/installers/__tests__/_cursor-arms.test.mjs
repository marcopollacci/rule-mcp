/**
 * The `.cursorrules` guard inside `installCursor`.
 *
 * The guard has two arms: a home without the file gets the instruction block,
 * and a home that already carries it is left alone. The aggregate installer
 * suites cover this only when the machine's state lines up, so the probe
 * drives both arms against a sandboxed home.
 */
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-cursor-arms-"));
const project = mkdtempSync(join(tmpdir(), "rule-mcp-cursor-arms-cwd-"));
const originalHome = process.env.HOME;
const originalCwd = process.cwd();

process.env.HOME = home;

process.env.USERPROFILE = home;
process.chdir(project);

const { installCursor } = await import("../_agents-cli.js");

test.after(() => {
  process.chdir(originalCwd);
  process.env.HOME = originalHome;
  process.env.USERPROFILE = originalHome;
  rmSync(home, { recursive: true, force: true });
  rmSync(project, { recursive: true, force: true });
});

const ENTRY = "/tmp/fake-rule-mcp.js";

test("a home without .cursorrules gets the instruction block", () => {
  assert.equal(existsSync(join(home, ".cursorrules")), false);

  installCursor({ entrypoint: ENTRY, dryRun: false, global: false });

  const rules = readFileSync(join(home, ".cursorrules"), "utf8");

  assert.match(rules, /rule-mcp/u, "the block is written");
  assert.ok(existsSync(join(home, ".cursor", "mcp.json")), "the server entry lands too");
});

test("a home that already carries the block is left alone", () => {
  const rules = join(home, ".cursorrules");
  const before = readFileSync(rules, "utf8");

  installCursor({ entrypoint: ENTRY, dryRun: false, global: false });

  assert.equal(readFileSync(rules, "utf8"), before, "a second install does not duplicate the block");
});
