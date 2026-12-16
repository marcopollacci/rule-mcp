/** A rule that declares `since` follows the project's versions, through every tool and the cache. */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";

process.env.RULE_MCP_STATE_DIR = mkdtempSync(join(tmpdir(), "rule-mcp-angular-version-"));
process.env.RULE_MCP_NO_TELEMETRY = "1";
process.env.RULE_MCP_NO_AUTOUPDATE = "1";
delete process.env.RULE_MCP_NO_CACHE;

const { registerGatewayTool } = await import("../../gateway/index.js");
const { callTool } = await import("../../router/index.js");
const { cacheClear } = await import("../../../core/cache/tool-cache/index.js");

const project = mkdtempSync(join(tmpdir(), "rule-mcp-angular-app-"));
const FIX = /Use @if, @for/;
const code = '<p data-part="note" *ngIf="open">x</p>\n';
const fileName = join(project, "note.component.html");

/** Pin the project to one Angular major. */
function useAngular(major) {
  writeFileSync(join(project, "package.json"), JSON.stringify({ dependencies: { "@angular/core": `^${major}.0.0` } }));
}

before(async () => {
  const { loadAllSkills } = await import("../../../core/skills/index.js");
  await loadAllSkills();
  registerGatewayTool();
});

beforeEach(() => cacheClear());
after(() => rmSync(project, { recursive: true, force: true }));

const CALLS = {
  "rule_tool_check with projectDir": ["rule_tool_check", { skill: "rule-frontend-angular", code, fileName: "note.component.html", projectDir: project }],
  "rule_tool_check with an absolute file": ["rule_tool_check", { skill: "rule-frontend-angular", code, fileName }],
  "the skill tool": ["rule_tool_frontend_angular", { mode: "check", code, fileName }],
  "the gateway": ["rule_tool_gateway", { prompt: "angular standalone component", framework: "angular", path: project, files: [{ path: "note.component.html", content: code }] }],
};

for (const [name, [tool, args]] of Object.entries(CALLS)) {
  test(`${name}: v16 passes, and an upgrade is not answered from the cache`, async () => {
    useAngular(16);
    assert.doesNotMatch(JSON.stringify(await callTool(tool, args)), FIX, "v16 has no @if to offer");

    useAngular(17);
    assert.match(JSON.stringify(await callTool(tool, args)), FIX, "the same call on v17 is a violation");

    useAngular(16);
    assert.doesNotMatch(JSON.stringify(await callTool(tool, args)), FIX, "and the v17 verdict does not leak back");
  });
}

test("with no version to read the rule assumes a current Angular", async () => {
  const result = await callTool("rule_tool_check", { skill: "rule-frontend-angular", code, fileName: "note.component.html" });

  assert.match(JSON.stringify(result), FIX);
});
