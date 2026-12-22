/** WS3-T5: a successful export runs pruneExports, so over-cap exports beyond the keep window go. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import test from "node:test";

import { getProjectPaths } from "@mcp/cli/paths/index.js";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-export-prune-"));
const project = mkdtempSync(join(tmpdir(), "rule-mcp-export-prune-project-"));
const previousHome = process.env.RULE_MCP_HOME;
const previousCwd = process.cwd();

process.env.RULE_MCP_HOME = home;
mkdirSync(join(project, ".git"), { recursive: true });
process.chdir(project);

const { appendEvents } = await import("../../store/index.js");
const { exportFlight } = await import("../index.js");

test.after(() => {
  process.chdir(previousCwd);
  if (previousHome === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousHome;
  }
  rmSync(home, { recursive: true, force: true });
  rmSync(project, { recursive: true, force: true });
});

test("a successful export prunes over-cap exports older than the keep window", () => {
  const { exportsDir } = getProjectPaths(project);
  const dayMs = 86_400_000;
  const old = (Date.now() - 200 * dayMs) / 1000;

  mkdirSync(exportsDir, { recursive: true });

  for (let index = 0; index < 11; index += 1) {
    const file = join(exportsDir, `old-${String(index).padStart(2, "0")}.flight`);

    writeFileSync(file, "{}");
    utimesSync(file, old - (11 - index) * 3600, old - (11 - index) * 3600);
  }

  appendEvents([{ ts: Date.now(), tool: "rule_tool" }]);

  const exported = exportFlight({ projectDir: project, exportedAt: Date.now() });

  assert.equal(existsSync(exported.file), true, "the new export is written");

  const left = readdirSync(exportsDir).sort();

  assert.equal(left.length, 10, "the cap of 10 exports is enforced after the export");
  assert.equal(left.includes("old-00.flight"), false, "the oldest over-cap export is gone");
  assert.equal(left.includes("old-01.flight"), false, "the second oldest over-cap export is gone");
  assert.equal(left.includes(exported.file.split("/").pop()), true, "the new export stays");
});
