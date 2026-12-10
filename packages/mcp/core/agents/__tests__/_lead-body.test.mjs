/**
 * @module test/agents/lead-body
 *
 * WS8-T1 to T5: the generated lead command names the team tool, forbids doing a
 * worker's step, describes the loop, picks one guardian by risk, and states that a
 * worker needs no command of its own.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { listAgentCommands } from "../commands/index.js";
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
