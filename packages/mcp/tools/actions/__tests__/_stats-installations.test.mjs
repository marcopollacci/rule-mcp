/** WS3-T1: rule_tool_stats reports how many installation ids the log holds. */
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-stats-installations-"));

process.env.RULE_MCP_HOME = home;
process.env.RULE_MCP_NO_AUTOUPDATE = "1";
delete process.env.RULE_MCP_NO_TELEMETRY;

const { registerStatsTool } = await import("../_stats.js");
const { callTool } = await import("../../router/index.js");
const { appendEvents } = await import("../../../core/telemetry/store/index.js");

registerStatsTool();

test("the stats report counts the installation ids in the log", async () => {
  const now = Date.now();

  appendEvents([
    { ts: now - 1000, tool: "rule_tool", installation: "install-one", durationMs: 1, ok: true },
    { ts: now - 500, tool: "rule_tool", installation: "install-two", durationMs: 1, ok: true },
    { ts: now, tool: "rule_tool", installation: "install-two", durationMs: 1, ok: true },
  ]);

  const result = await callTool("rule_tool_stats", { scope: "week" });
  const body = result.content.map((part) => part.text).join("\n");

  assert.equal(result.isError, undefined);
  assert.match(body, /2 installation id\(s\) in this log/u, "two ids from one reinstall are counted");
  assert.match(body, /reinstall starts (?:a )?new one/u, "the report says why there can be more than one");
});
