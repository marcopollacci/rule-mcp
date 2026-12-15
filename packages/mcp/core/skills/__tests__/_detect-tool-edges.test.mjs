/** The detect tool handler covers empty path and the vanilla wording arm. */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const { registerDetectTool } = await import("../_detect-tool.js");
const { _tools, resetTools } = await import("../../../tools/router/_registry.js");

registerDetectTool();
const handler = _tools.find((tool) => tool.name === "rule_tool_detect").handler;

test("the detect handler handles the default path and a vanilla project", async () => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-detect-edge-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "plain-app" }));
  try {
    const result = await handler({ path: root });
    const payload = JSON.parse(result.content[0].text);
    assert.match(payload.message, /Detected vanilla JS project/);
    const fallback = await handler({});
    assert.ok(JSON.parse(fallback.content[0].text).projectName);
  } finally {
    rmSync(root, { recursive: true, force: true });
    resetTools();
  }
});
