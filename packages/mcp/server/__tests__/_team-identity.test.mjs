/** @module test/server/team-identity - native OpenCode identity comes from each request */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-native-join-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { createTeam, readTeam } = await import("../../core/team/index.js");
const { clearTools } = await import("../../tools/router/index.js");
const { registerTeamTool } = await import("../../tools/team/_register.js");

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

test("two pooled OpenCode requests join with their own runtime session ids", async () => {
  const { registerToolHandlers } = await import("../_tool-handlers.js");
  const handlers = [];
  clearTools();
  registerTeamTool();
  registerToolHandlers({ setRequestHandler: (_schema, handler) => handlers.push(handler), getClientVersion: () => ({ name: "opencode", version: "test" }) });
  createTeam({
    repository: home,
    id: "native",
    lead: { host: "opencode", runtime: "local", sessionId: null },
    members: [{ name: "qa", role: "qa", host: "opencode", runtime: "local", isolation: "worktree", worktree: home }],
  });
  const call = (sessionId, member) =>
    handlers[1]({
      params: {
        name: "rule_tool_team",
        arguments: { action: "join", repository: home, teamId: "native", sessionId: "stale-caller-id", ...(member && { member }) },
        _meta: { "ai.opencode/sessionID": sessionId },
      },
    });
  const lead = await call("native-lead");
  const qa = await call("native-qa", "qa");

  assert.notEqual(lead.isError, true, lead.content[0].text);
  assert.notEqual(qa.isError, true, qa.content[0].text);
  assert.equal(readTeam(home, "native").lead.sessionId, "native-lead");
  assert.equal(readTeam(home, "native").members[0].sessionId, "native-qa");
  const assigned = await handlers[1]({
    params: {
      name: "rule_tool_team",
      arguments: { action: "assign", repository: home, teamId: "native", member: "qa", caller: "stale-caller-id", plan: "feature", step: "WS1-T1" },
      _meta: { "ai.opencode/sessionID": "native-lead" },
    },
  });

  assert.notEqual(assigned.isError, true, assigned.content[0].text);
  assert.equal(readTeam(home, "native").members[0].assignment.by, "native-lead");
});

test("missing runtime identity never falls back to another session or a generated id", async () => {
  const { registerToolHandlers } = await import("../_tool-handlers.js");
  const handlers = [];
  registerToolHandlers({ setRequestHandler: (_schema, handler) => handlers.push(handler), getClientVersion: () => ({ name: "opencode", version: "test" }) });
  createTeam({ repository: home, id: "missing", lead: { host: "opencode", runtime: "local", sessionId: null } });
  const answer = await handlers[1]({ params: { name: "rule_tool_team", arguments: { action: "join", repository: home, teamId: "missing", host: "opencode" } } });

  assert.equal(answer.isError, true);
  assert.equal(readTeam(home, "missing").lead.sessionId, null);
});
