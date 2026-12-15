/** Coverage edges for the team CLI commands and command definitions. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-cli-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
process.env.RULE_MCP_HOME = home;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { commandDefinition } = await import("../../../core/agents/commands/index.js");
const { createTeam, writeTeam } = await import("../../../core/team/index.js");
const { teamSpawnCommand, teamStatusCommand } = await import("../_team.js");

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

test("command definitions cover unknown commands and optional argument hints", () => {
  assert.throws(() => commandDefinition("rule-nope"), /Unknown command/u);
  assert.match(commandDefinition("rule-handoff").argumentHint, /options/u);
  assert.equal(commandDefinition("rule-area").argumentHint, "<area> <request>");
});

test("team spawn and status cover missing, ambiguous, single and roster branches", () => {
  const repository = join(home, "repo");
  mkdirSync(repository, { recursive: true });
  const lead = { host: "claude", runtime: "local", sessionId: "lead" };
  assert.equal(teamSpawnCommand({ projectDir: repository, teamId: "missing" }), 1);
  assert.equal(teamSpawnCommand({ projectDir: repository }), 1);
  createTeam({ repository, id: "one", lead, members: [{ name: "w", role: "backend", host: "claude", runtime: "local", isolation: "shared" }] });
  assert.equal(teamStatusCommand({ projectDir: repository }), 0);
  assert.equal(teamSpawnCommand({ projectDir: repository, dryRun: true }), 0);
  mkdirSync(join(repository, ".context"), { recursive: true });
  writeFileSync(join(repository, ".context", "team.json"), JSON.stringify({ version: 1, roles: { backend: ["src"] }, members: [] }));
  assert.equal(teamSpawnCommand({ projectDir: repository, teamId: "one", dryRun: true }), 0);
  createTeam({ repository, id: "two", lead, members: [] });
  assert.equal(teamSpawnCommand({ projectDir: repository }), 1);
  assert.equal(teamStatusCommand({ projectDir: repository, teamId: "two" }), 0);
});
