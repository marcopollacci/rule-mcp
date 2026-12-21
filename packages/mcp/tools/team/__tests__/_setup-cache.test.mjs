/** @module test/tools/team/setup-cache - generated ids and joined state must stay live */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-live-team-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR, RULE_MCP_NO_CACHE: process.env.RULE_MCP_NO_CACHE };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
delete process.env.RULE_MCP_NO_CACHE;
const { clearTools, callTool } = await import("../../router/index.js");
const { registerTeamTool } = await import("../_register.js");
const { registerStateTool } = await import("../../state/_register.js");
const { createTeam, bindMember } = await import("../../../core/team/index.js");
clearTools();
registerTeamTool();
registerStateTool();

after(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  rmSync(home, { recursive: true, force: true });
});

test("each new setup interview generates a fresh team id with the cache enabled", async () => {
  const args = { action: "setup", repository: home };
  const first = await callTool("rule_tool_team", args);
  const second = await callTool("rule_tool_team", args);

  assert.notEqual(JSON.parse(first.content[0].text).teamId, JSON.parse(second.content[0].text).teamId);
});

test("the team screen observes a member joining after its first read", async () => {
  createTeam({
    repository: home,
    id: "live",
    lead: { host: "codex", runtime: "local", sessionId: null },
    members: [{ name: "qa", role: "qa", host: "opencode", isolation: "worktree" }],
  });
  const args = { projectDir: home, team: "live" };
  const before = await callTool("rule_tool_state", args);
  assert.ok(before.content[0].text.includes("`reserved`"));
  bindMember({ repository: home, teamId: "live", name: "qa", host: "opencode", sessionId: "real-native-qa" });
  const after = await callTool("rule_tool_state", args);

  assert.ok(after.content[0].text.includes("`active`"), after.content[0].text);
});
