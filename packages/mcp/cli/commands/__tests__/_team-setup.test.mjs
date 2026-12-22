/** @module test/cli/team-setup - the interview cancels safely and creates a usable roster */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Command } from "commander";
import { registerTeamCommand } from "../../_register-team.js";

const home = mkdtempSync(join(tmpdir(), "rule-team-cli-setup-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };
process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;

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

test("team setup is registered with project and team options", () => {
  const program = new Command();
  registerTeamCommand(program);
  const setup = program.commands[0].commands.find((command) => command.name() === "setup");
  assert.ok(setup, "team setup is a real CLI command");
  assert.ok(setup.options.some((option) => option.long === "--dir"));
  assert.ok(setup.options.some((option) => option.long === "--team"));
});

test("a non-interactive invocation exits with instructions and writes nothing", async () => {
  const { teamSetupCommand } = await import("../_team-setup.js");
  const root = join(home, "non-tty");
  mkdirSync(root);
  const lines = [];
  assert.equal(await teamSetupCommand({ projectDir: root, interactive: false, out: (line) => lines.push(line) }), 1);
  assert.ok(lines.join("\n").includes("question UI"));
  assert.equal(existsSync(join(root, ".context/team.json")), false);
});

test("canceling the interview writes nothing", async () => {
  const { teamSetupCommand } = await import("../_team-setup.js");
  const root = join(home, "cancel");
  mkdirSync(root);
  const prompts = { select: async () => Symbol.for("cancel"), text: async () => Symbol.for("cancel"), isCancel: (value) => typeof value === "symbol" };
  assert.equal(await teamSetupCommand({ projectDir: root, interactive: true, prompts, out: () => {} }), 1);
  assert.equal(existsSync(join(root, ".context/team.json")), false);
});

test("the CLI saves only after its review and prints member bootstraps", async () => {
  const { teamSetupCommand } = await import("../_team-setup.js");
  const { readTeam } = await import("../../../core/team/index.js");
  const root = join(home, "create");
  mkdirSync(root);
  const texts = ["worker", "src/"];
  const selects = ["codex", "architect", "claude", "shared"];
  const confirmations = [true, false, true];
  const lines = [];
  const prompts = {
    text: async () => texts.shift(),
    select: async () => selects.shift(),
    confirm: async () => {
      assert.equal(existsSync(join(root, ".context/team.json")), false, "nothing is saved before confirmation");

      return confirmations.shift();
    },
    isCancel: () => false,
  };

  assert.equal(await teamSetupCommand({ projectDir: root, teamId: "project", interactive: true, prompts, out: (line) => lines.push(line) }), 0);
  assert.equal(readTeam(root, "project").members[0].host, "claude");
  assert.deepEqual(JSON.parse(readFileSync(join(root, ".context/team.json"), "utf8")).roles.architect, ["src/"]);
  assert.ok(lines.join("\n").includes("action=join"));
  assert.ok(lines.some((line) => line.startsWith("Repository:")));
  assert.ok(lines.every((line) => !line.includes('"sessionId"')));
});

test("declining the final review leaves both roster and ledger absent", async () => {
  const { teamSetupCommand } = await import("../_team-setup.js");
  const { readTeam } = await import("../../../core/team/index.js");
  const root = join(home, "declined");
  const texts = ["worker"];
  const selects = ["codex", "architect", "claude", "shared"];

  mkdirSync(root);
  const prompts = { text: async () => texts.shift(), select: async () => selects.shift(), confirm: async () => false, isCancel: () => false };

  assert.equal(await teamSetupCommand({ projectDir: root, teamId: "declined", interactive: true, prompts, out: () => {} }), 1);
  assert.equal(existsSync(join(root, ".context/team.json")), false);
  assert.equal(readTeam(root, "declined"), null);
});

test("an existing team can be reused without opening prompts or changing its lead", async () => {
  const { teamSetupCommand } = await import("../_team-setup.js");
  const { readTeam } = await import("../../../core/team/index.js");
  const root = join(home, "create");
  const before = readTeam(root, "project");

  assert.equal(await teamSetupCommand({ projectDir: root, teamId: "project", interactive: true, prompts: {}, out: () => {} }), 0);
  assert.deepEqual(readTeam(root, "project"), before);
});

test("the default interview asks for neither native ids nor writable path knowledge", async () => {
  const { teamSetupCommand } = await import("../_team-setup.js");
  const { teamRecords } = await import("../../../core/team/index.js");
  const root = join(home, "defaults");
  const selects = ["codex", "architect", "claude", "shared"];
  const confirmations = [false, false, true];
  mkdirSync(root);
  const prompts = {
    select: async () => selects.shift(),
    text: async (options) => {
      assert.doesNotMatch(options.message, /session|runtime|writable|prefix|team name/iu);

      return options.initialValue ?? "";
    },
    confirm: async () => confirmations.shift(),
    isCancel: () => false,
  };

  assert.equal(await teamSetupCommand({ projectDir: root, interactive: true, prompts, out: () => {} }), 0);
  const [record] = teamRecords(root);

  assert.match(record.id, /^team-/u);
  assert.equal(record.lead.sessionId, null);
  assert.equal(record.members[0].name, "architect-claude");
});
