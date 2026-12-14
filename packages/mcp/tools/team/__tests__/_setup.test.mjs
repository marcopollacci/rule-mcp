/** @module test/tools/team/setup - setup fields survive the public MCP schema */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-team-schema-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { clearTools, callTool } = await import("../../router/index.js");
const { registerTeamTool } = await import("../_register.js");
clearTools();
registerTeamTool();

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

test("setup with no repository fails instead of writing into the server cwd", async () => {
  const missing = await callTool("rule_tool_team", { action: "setup" }).catch((error) => ({ isError: true, content: [{ text: String(error) }] }));

  assert.equal(missing.isError, true, "a missing repository is refused");
  assert.match(JSON.stringify(missing.content), /repository/iu);
});

test("assign accepts a call without repository", async () => {
  const answer = await callTool("rule_tool_team", { action: "assign", teamId: "missing", caller: "lead", member: "dev", plan: "p", step: "WS1-T1" });

  assert.equal(answer.isError, true, "no team is recorded there");
  assert.doesNotMatch(answer.content[0].text, /repository is required|needs an explicit repository|invalid_type/iu, "the schema accepts the lead body's assign call");
});

test("the schema exposes questions, preview, confirmation and member worktree", async () => {
  const questions = await callTool("rule_tool_team", { action: "setup", repository: home });
  assert.notEqual(questions.isError, true);
  assert.equal(JSON.parse(questions.content[0].text).phase, "interview");
  const selected = {
    action: "setup",
    repository: home,
    teamId: "schema",
    lead: { host: "codex", runtime: "local", sessionId: "real-lead" },
    roles: { architect: ["src/"] },
    members: [{ name: "architect", role: "architect", host: "pi", isolation: "worktree", worktree: home }],
  };
  const preview = await callTool("rule_tool_team", selected);
  assert.notEqual(preview.isError, true, preview.content[0].text);
  assert.equal(JSON.parse(preview.content[0].text).phase, "preview");
  const saved = await callTool("rule_tool_team", { ...selected, confirm: true });

  assert.notEqual(saved.isError, true, saved.content[0].text);
  assert.equal(JSON.parse(saved.content[0].text).phase, "saved");
});
