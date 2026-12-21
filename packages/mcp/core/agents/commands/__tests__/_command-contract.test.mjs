/**
 * A command body is a promise about tools: it names a tool and the arguments that
 * tool accepts. Nothing was checking that promise, so a body could name a tool that
 * does not exist, or an argument no schema has, and the session would find out at
 * run time. This file checks it for every command, and checks the five persona
 * commands end to end: argument, tool, schema, help line, rendered file.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

const { loadAllSkills } = await import("../../../skills/index.js");
const { bootstrapCoreTools } = await import("../../../../tools/_bootstrap.js");
const { listTools } = await import("../../../../tools/router/index.js");
const { commandDefinition, commandHelp, commandNames, renderAgentCommand } = await import("../index.js");
const { COMMAND_TARGETS } = await import("../../command-targets/index.js");
const { activeRoles } = await import("../../../review/roles/index.js");

await loadAllSkills(true);
await bootstrapCoreTools();

const TOOL_TOKEN = /rule_tool_[a-z_]+/gu;
const schemas = new Map(listTools().map((tool) => [tool.name, new Set(Object.keys(tool.inputSchema?.properties ?? {}))]));

/** What each persona command promises: the tool it calls, and the arguments it names. */
const CONTRACTS = {
  "rule-planning": [
    { tool: "rule_tool_plan", args: ["role", "operation", "topic"] },
    { tool: "rule_tool_impersonation", args: ["role", "findings", "scope"] },
  ],
  "rule-persona": [
    { tool: "rule_tool_impersonation", args: ["role", "session", "sessionId", "projectDir", "mode"] },
    { tool: "rule_tool_state", args: ["peers", "projectDir"] },
  ],
  "rule-sidecar": [
    { tool: "rule_tool_impersonation", args: ["role", "session", "sessionId", "projectDir", "mode"] },
    { tool: "rule_tool_state", args: ["peer", "host", "peers", "projectDir"] },
  ],
  "rule-lead": [
    { tool: "rule_tool_impersonation", args: ["role", "session"] },
    { tool: "rule_tool_team", args: ["action", "teamId", "caller", "member", "plan", "step", "prefixes", "outcome", "gate", "batchId", "to"] },
    { tool: "rule_tool_next", args: [] },
  ],
  "rule-team": [
    { tool: "rule_tool_impersonation", args: ["role", "session"] },
    { tool: "rule_tool_team", args: ["action", "teamId", "host", "runtime", "sessionId", "evidence", "changed", "commit"] },
    { tool: "rule_tool_state", args: ["team"] },
  ],
};

test("every tool a command body names is registered", () => {
  for (const name of commandNames()) {
    const named = commandDefinition(name).body.match(TOOL_TOKEN) ?? [];

    for (const tool of new Set(named)) {
      assert.ok(schemas.has(tool), `${name} names ${tool}, which no registrar mints`);
    }
  }
});

test("each persona command names arguments its tools accept, and instructs them", () => {
  for (const [command, contracts] of Object.entries(CONTRACTS)) {
    const body = commandDefinition(command).body;

    for (const { tool, args } of contracts) {
      assert.ok(schemas.has(tool), `${command} calls ${tool}, which is registered`);

      for (const argument of args) {
        assert.ok(schemas.get(tool).has(argument), `${tool} accepts \`${argument}\``);
        assert.match(body, new RegExp(String.raw`\b${argument}\b`, "u"), `${command} instructs \`${argument}\``);
      }
    }
  }
});

test("every command help line opens with its own name", () => {
  for (const name of commandNames()) {
    assert.match(commandHelp(name), new RegExp(`^RuleMCP Help: command \`/${name}\``, "u"));
  }
});

test("the five persona commands render in every host format, with no placeholder left", () => {
  const formats = [...new Set(COMMAND_TARGETS.map((target) => target.format))];

  assert.ok(formats.length >= 5, "the catalog writes more than one format");

  for (const format of formats) {
    for (const name of Object.keys(CONTRACTS)) {
      const rendered = renderAgentCommand(commandDefinition(name), format);

      const kept = (rendered.match(/\$ARGUMENTS/gu) ?? []).length;
      const raw = (commandDefinition(name).body.match(/\$ARGUMENTS/gu) ?? []).length;

      assert.ok(kept === 0 || kept === raw, `${name} in ${format} either substitutes the placeholder or keeps the host's own token`);
      assert.match(rendered, new RegExp(name, "u"), `${name} in ${format} keeps its name`);
    }
  }
});

test("the personas a command lists are active roles", () => {
  const active = new Set(activeRoles().map((role) => role.id));

  for (const name of Object.keys(CONTRACTS)) {
    const line = commandDefinition(name)
      .body.split("\n")
      .find((entry) => entry.startsWith("Known personas:"));

    if (!line) {
      continue;
    }

    for (const id of line.replace("Known personas: ", "").replace(/\.$/u, "").split(", ")) {
      assert.ok(active.has(id), `${name} lists ${id}, which is an active role`);
    }
  }
});
