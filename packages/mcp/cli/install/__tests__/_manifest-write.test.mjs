/** The bulk manifest and README write: string or array, defaults and explicit fields. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-manifest-write-"));

process.env.RULE_MCP_HOME = home;

const { writeInstalledManifest } = await import("../_manifest-write.js");
const { readmePath } = await import("../_manifest-hosts.js");

test("writeInstalledManifest accepts one agent and uses the stdio defaults", () => {
  const path = writeInstalledManifest("claude");
  assert.ok(path.endsWith("install.json"));
  const readme = readFileSync(readmePath(), "utf8");
  assert.match(readme, /Transport: stdio/);
  assert.match(readme, /Entrypoint: /);
  assert.match(readme, /Agents: claude/);
});

test("writeInstalledManifest accepts a list with a mode and entrypoint", () => {
  writeInstalledManifest(["claude", "codex"], "/bin/rule-mcp", true, "daemon");
  const readme = readFileSync(readmePath(), "utf8");
  assert.match(readme, /Transport: daemon/);
  assert.match(readme, /Entrypoint: \/bin\/rule-mcp/);
  assert.match(readme, /Agents: claude, codex/);
});
