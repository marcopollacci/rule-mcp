/**
 * @module test/agents/lead-body
 *
 * WS8-T1 to T5: the generated lead command names the team tool, forbids doing a
 * worker's step, describes the loop, picks one guardian by risk, and states that a
 * worker needs no command of its own.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { listAgentCommands, renderAgentCommand } from "../commands/index.js";
import { GUARDIANS } from "../commands/_bodies-lead.js";
import { activeRoles } from "../../review/roles/index.js";

const lead = () => listAgentCommands().find((command) => command.name === "rule-lead");

test("the lead command exists and carries the request", () => {
  assert.ok(lead(), "rule-lead is generated with the rest");
  assert.match(lead().body, /\$ARGUMENTS/u);
});

test("it names the team tool and forbids doing a worker's step", () => {
  assert.match(lead().body, /rule_tool_team/u);
  assert.match(lead().body, /never write a worker's step/u);
  assert.match(lead().body, /never tick one on its word/u);
});

test("the lead interviews the person after impersonation and before assigning work", () => {
  const body = lead().body;
  const impersonation = body.indexOf("rule_tool_impersonation");
  const interview = body.indexOf("team setup interview");
  const assignment = body.indexOf("action=assign");

  assert.ok(interview > impersonation, "team selection follows the persona switch");
  assert.ok(assignment > interview, "no step is assigned before team selection");
  assert.ok(body.includes("question UI"), "choices use the host's interactive questions");
  assert.ok(body.includes("action=setup"), "the lead uses the shared setup interview");
  assert.ok(body.includes(".context/team.json"), "the lead persists the selected roster");
  assert.ok(body.includes("rule-mcp team setup"), "the CLI exposes the same interview");
});

test("the setup interview selects members and preserves existing teams", () => {
  const body = lead().body;

  for (const choice of ["member name", "role", "host", "isolation", "path prefixes", "native session id"]) {
    assert.ok(body.includes(choice), `the interview covers ${choice}`);
  }

  assert.ok(body.includes("reuse"), "an existing team can be reused");
  assert.ok(body.includes("Never overwrite"), "existing teams stay intact");
  assert.ok(body.includes("bootstrap"), "members receive their join instructions");
});

test("the interview is rendered for each harness command format", () => {
  for (const format of ["args", "opencode", "prompt", "plain", "skill"]) {
    const rendered = renderAgentCommand(lead(), format);
    assert.ok(rendered.includes("team setup interview"), format);
    assert.ok(rendered.includes("action=setup"), format);
    assert.ok(rendered.includes("confirm=true"), format);
  }
});

test("the loop is assign, wait, verdict, integrate, tick", () => {
  const body = lead().body;

  for (const step of ["action=assign", "action=verdict", "action=reassign", "rule_tool_next", "gates after each merge"]) {
    assert.ok(body.includes(step), `the body states ${step}`);
  }

  assert.match(body, /after the pass and the integration\. Not before\./u, "the tick waits for the evidence");
  assert.match(body, /one instruction/u, "the verdict carries the instruction the worker runs next");
});

test("one guardian is chosen by risk, and every name is an active role", () => {
  const active = new Set(activeRoles().map((role) => role.id));

  assert.equal(GUARDIANS.length, 3, "one guardian per feature, not the panel: the four risks sit in three roles");

  for (const guardian of GUARDIANS) {
    assert.ok(active.has(guardian), `${guardian} is an active role`);
  }
});

test("a worker gets no command of its own", () => {
  assert.equal(
    listAgentCommands().some((command) => /worker|member/.test(command.name) && command.name !== "rule-skill"),
    false,
    "the worker's instructions arrive as the bootstrap prompt and as delivered items",
  );
});
