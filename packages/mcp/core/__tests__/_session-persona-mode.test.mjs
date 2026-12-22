/** @module test/session-persona-mode - persona and sidecar keep separate operating modes. */
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { projectKey } from "rule-mcp-shared";

const home = mkdtempSync(join(tmpdir(), "rule-persona-mode-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };

process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;

const { setSessionPersona } = await import("../directive/_session-persona.js");
const { commandDefinition } = await import("../agents/commands/index.js");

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

test("persona and sidecar modes stay distinct when the role changes", () => {
  const project = join(home, "mode");
  const file = join(home, "state", "persona", `${projectKey(project)}-s-mode.json`);

  setSessionPersona("reviewer", project, "mode", { mode: "sidecar" });
  assert.equal(JSON.parse(readFileSync(file, "utf8")).mode, "sidecar");
  setSessionPersona("engineer", project, "mode");
  assert.equal(JSON.parse(readFileSync(file, "utf8")).mode, "persona");
});

test("persona and sidecar commands pass their mode and native session identity", () => {
  const persona = commandDefinition("rule-persona").body;
  const sidecar = commandDefinition("rule-sidecar").body;

  assert.match(persona, /mode=persona/u);
  assert.match(sidecar, /mode=sidecar/u);
  assert.match(sidecar, /sessionId/u);
  assert.match(sidecar, /projectDir/u);
});
