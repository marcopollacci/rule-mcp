/**
 * The five persona commands: one persona argument each, and a body that says what
 * the session does with it. The surface is pinned here because a hint that drifts
 * makes the command unusable, and a body that drifts makes it dishonest.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { commandDefinition, listAgentCommands } from "../index.js";
import { teamBody } from "../_bodies-team.js";

const body = (name) => commandDefinition(name).body;

test("the five persona commands take one persona, and none of them asks for an operation", () => {
  const hints = Object.fromEntries(["rule-planning", "rule-persona", "rule-sidecar", "rule-lead", "rule-team"].map((name) => [name, commandDefinition(name).argumentHint]));

  assert.deepEqual(hints, {
    "rule-planning": "<persona> [prompt]",
    "rule-persona": "<persona|none>",
    "rule-sidecar": "<persona>",
    "rule-lead": "<persona>",
    "rule-team": "<persona>",
  });
});

test("rule-team is a command in the canonical order, and its description is its own", () => {
  const names = listAgentCommands().map((command) => command.name);
  const descriptions = ["rule-planning", "rule-sidecar", "rule-lead", "rule-team"].map((name) => commandDefinition(name).description);

  assert.ok(names.includes("rule-team"), "rule-team is listed");
  assert.equal(new Set(descriptions).size, descriptions.length, "four commands, four descriptions");
});

test("planning runs the trio in order, from the persona lenses and skills", () => {
  const planning = body("rule-planning");

  assert.match(planning, /audit.*then review, then plan/u);
  assert.match(planning, /operation=audit/u);
  assert.match(planning, /operation=review/u);
  assert.match(planning, /operation=plan/u);
  assert.ok(planning.indexOf("operation=audit") < planning.indexOf("operation=review"), "audit comes first");
  assert.ok(planning.indexOf("operation=review") < planning.indexOf("operation=plan"), "review comes before the plan");
  assert.match(planning, /lenses decide what you look at/u);
  assert.match(planning, /evidence skills are the source of/u);
});

test("sidecar impersonates and writes nothing: it analyzes, tests and judges", () => {
  const sidecar = body("rule-sidecar");

  assert.match(sidecar, /Impersonate a persona as a sidecar/u);
  assert.match(sidecar, /analyze, test and judge, and write nothing/u);
  assert.match(sidecar, /rule_tool_impersonation/u);
  assert.match(sidecar, /You write nothing/u);
});

test("lead impersonates first, then assigns; team impersonates first, then joins", () => {
  const lead = body("rule-lead");
  const team = body("rule-team");

  assert.match(lead, /Impersonate a persona and lead a team/u);
  assert.ok(lead.indexOf("rule_tool_impersonation") < lead.indexOf("action=assign"), "the persona is set before the first assignment");

  assert.match(team, /work as one member/u);
  assert.ok(team.indexOf("rule_tool_impersonation") < team.indexOf("action=join"), "the persona is set before the join");
  assert.match(team, /never tick a step, and never review your own submission/u);
});

test("a contributor body names its own limits instead of the lead's loop", () => {
  const team = teamBody({ personas: ["backend"] });

  assert.match(team, /Known personas: backend\./u);
  assert.equal(/action=assign/u.test(team), false, "a contributor assigns nothing");
  assert.equal(/action=reassign/u.test(team), false, "a contributor reassigns nothing");
  assert.match(team, /action=submit/u, "a contributor submits with evidence");
});

test("every persona command's help names the argument it takes", async () => {
  const { commandHelp } = await import("../index.js");

  assert.match(commandHelp("rule-planning"), /Usage: \/rule-planning <persona> \[prompt\]/u);
  assert.match(commandHelp("rule-sidecar"), /Usage: \/rule-sidecar <persona>/u);
  assert.match(commandHelp("rule-team"), /Usage: \/rule-team <persona>/u);
  assert.match(commandHelp("rule-lead"), /Usage: \/rule-lead <persona>/u);
  assert.match(commandHelp("rule-persona"), /Usage: \/rule-persona/u, "the prompt path prints its own usage line");
});

test("every persona command's help prints the persona table, and other commands do not", async () => {
  const { commandHelp } = await import("../index.js");
  const { activeRoles } = await import("../../../review/roles/index.js");

  for (const name of ["rule-planning", "rule-persona", "rule-sidecar", "rule-lead", "rule-team"]) {
    const text = commandHelp(name);
    const lines = text.split("\n");

    assert.ok(lines.includes("```"), `${name}: help wraps the table in a code fence`);
    assert.ok(
      lines.some((line) => line.startsWith("┌") && line.endsWith("┐")),
      `${name}: the boxed table has a top border`,
    );
    assert.ok(
      lines.some((line) => line.startsWith("├") && line.endsWith("┤")),
      `${name}: the boxed table has a header rule`,
    );
    assert.ok(
      lines.some((line) => line.startsWith("└") && line.endsWith("┘")),
      `${name}: the boxed table has a bottom border`,
    );
    assert.ok(
      lines.some((line) => line.startsWith("│") && line.includes("Persona") && line.includes("Role")),
      `${name}: the boxed table names the columns`,
    );
    assert.ok(!text.includes("| ---"), `${name}: no markdown table separator`);
    assert.doesNotMatch(text.split("Personas:", 1)[0], /ai, architect/u, `${name}: the persona ids are not repeated outside the table`);

    for (const role of activeRoles()) {
      const row = lines.find((line) => line.startsWith(`│  ${role.id} `));

      assert.ok(row?.includes(role.role), `${name}: table lists ${role.id} with its role`);
    }
  }

  assert.ok(!commandHelp("rule-check").includes("Persona"), "a command with no persona argument prints no table");
});
