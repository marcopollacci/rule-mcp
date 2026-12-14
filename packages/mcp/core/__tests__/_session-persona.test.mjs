/**
 * @module test/session-persona
 *
 * The persona a session runs as is the one thing `/rule-persona` writes, so it
 * has to survive every prompt: the two directives the harness injects are the
 * only place a session-wide instruction can live. The switch writes nothing
 * else, and the operation it does not run is `/rule-planning`.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

// The record lives under RULE_MCP_HOME, so the whole file is isolated first.
const home = mkdtempSync(join(tmpdir(), "rule-mcp-persona-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { PERSONA_NONE, personaDirectiveLine, readSessionPersona, setSessionPersona } = await import("../directive/index.js");
const { promptDirective, sessionDirective } = await import("../directive/index.js");
const { commandDefinition } = await import("../agents/commands/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

test("a persona is set, read back and cleared", () => {
  const project = join(home, "project");

  assert.equal(readSessionPersona(project), "", "a project with no record has no persona");
  assert.deepEqual(setSessionPersona("security", project), { persona: "security", key: "project" });
  assert.equal(readSessionPersona(project), "security");
  assert.deepEqual(setSessionPersona(PERSONA_NONE, project), { persona: "", key: "project" }, "none clears it");
  assert.equal(readSessionPersona(project), "", "and the record is gone");
});

test("one project's persona is not another's", () => {
  setSessionPersona("backend", join(home, "a"));
  setSessionPersona("data", join(home, "b"));

  assert.equal(readSessionPersona(join(home, "a")), "backend");
  assert.equal(readSessionPersona(join(home, "b")), "data");
});

test("the SessionStart directive carries the persona, and the anchor repeats it", () => {
  const project = process.cwd();

  setSessionPersona("security", project);

  assert.ok(sessionDirective().includes(personaDirectiveLine("security")), "the full directive names the persona");
  assert.match(promptDirective(), /persona security/u, "the per-prompt anchor repeats it");

  setSessionPersona(PERSONA_NONE, project);

  assert.doesNotMatch(sessionDirective(), /Persona:/u, "and it stops when the persona is cleared");
  assert.doesNotMatch(promptDirective(), /persona security/u, "the anchor stops too");
});

test("both directives carry the replacement persona, and SessionStart names the replace and clear commands", () => {
  const project = join(home, "switch");

  setSessionPersona("qa", project, "switch");
  assert.match(sessionDirective(project, "switch"), /\bqa\b/u, "the directive names the saved role");
  assert.match(promptDirective(project, "switch"), /\bqa\b/u, "the anchor names the saved role");
  assert.ok(promptDirective(project, "switch").length <= 120, "the per-prompt anchor stays within 120 chars");

  const start = sessionDirective(project, "switch").replaceAll("`", "");

  assert.match(start, /user-selected/u, "the saved persona comes from user choice");
  assert.ok(start.includes("/rule-persona <role> replaces"), "the command can replace the role named by this directive");
  assert.ok(start.includes("/rule-persona none clears"), "the command can clear the saved role");

  setSessionPersona("team-lead", project, "switch");
  assert.match(sessionDirective(project, "switch"), /team-lead/u, "the directive carries the replacement persona");
  assert.match(promptDirective(project, "switch"), /team-lead/u, "the anchor carries the replacement persona");
  assert.doesNotMatch(promptDirective(project, "switch"), /\bqa\b/u, "the old persona is gone");
});

test("the switch does not run an operation, and the planning command does", () => {
  const persona = commandDefinition("rule-persona");
  const planning = commandDefinition("rule-planning");
  const sidecar = commandDefinition("rule-sidecar");

  assert.match(persona.body, /session=true/u, "the switch asks for the session persona");
  assert.doesNotMatch(persona.body, /rule_tool_plan/u, "and starts no audit");
  assert.match(planning.body, /rule_tool_plan/u, "planning runs the operation");
  assert.match(planning.body, /\$ARGUMENTS/u, "with its three positional arguments");
  assert.match(planning.body, /operation=plan/u, "including the deepest one");
  assert.match(sidecar.body, /intercom_send/u, "the sidecar hands the peer its next step");
  assert.ok(sidecar.body.includes("peer=<peer-session>"), "and reads the peer through the state tool");
});

test("an empty argument and a corrupt record both mean no persona", async () => {
  const project = join(home, "corrupt");
  const { projectKey } = await import("rule-mcp-shared");
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const file = join(home, "state", "persona", `${projectKey(project)}.json`);

  assert.deepEqual(setSessionPersona("  ", project), { persona: "", key: "project" }, "whitespace clears it");

  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, "{not json", "utf8");

  assert.equal(readSessionPersona(project), "", "a record that cannot be read is no persona");
});

test("every persona body renders with and without its inputs", async () => {
  const { personaCommands } = await import("../agents/commands/_definitions-personas.js");
  const { personaImpersonationBody, personaPlanningBody } = await import("../agents/commands/_personas.js");
  const { sidecarBody } = await import("../agents/commands/_bodies-sidecar.js");

  assert.match(personaPlanningBody(), /Run the persona trio on one persona/u);
  assert.match(personaPlanningBody([{ id: "security", role: "Security Engineer" }]), /security/u);
  assert.doesNotMatch(sidecarBody(), /Known personas/u, "no list, no line");
  assert.match(sidecarBody({ personas: ["security"] }), /Known personas: security/u);
  assert.match(personaImpersonationBody(), /session=true/u, "the switch always asks for the session record");

  assert.equal(personaCommands("rule-check"), null, "another command is not a persona command");
});

test("a record written as none, or with no role, reads as no persona", async () => {
  const { projectKey } = await import("rule-mcp-shared");
  const { mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const project = join(home, "shape");
  const file = join(home, "state", "persona", `${projectKey(project)}.json`);

  mkdirSync(join(file, ".."), { recursive: true });

  for (const record of [{ role: "none" }, { at: 1 }, { role: 42 }]) {
    rmSync(file, { force: true });
    writeFileSync(file, JSON.stringify(record), "utf8");

    assert.equal(readSessionPersona(project), "", `${JSON.stringify(record)} is no persona`);
  }
});
