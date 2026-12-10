/**
 * The two general commands whose bodies no test had ever executed: they advance
 * the plan and report the state. Both are promises a session acts on, so the two
 * that matter are pinned here: a tick needs evidence on disk, and a report writes
 * nothing.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { commandDefinition } from "../index.js";

const body = (name) => commandDefinition(name).body;

test("rule-next ticks only with an evidence path, and reads the plan before the work", () => {
  const next = body("rule-next");

  assert.match(next, /`rule_tool_next`/u);
  assert.match(next, /`complete: true` and `evidence`/u);
  assert.match(next, /ticks the checkbox only when the path exists/u);
  assert.match(next, /Execute that step and nothing else/u);
  assert.match(next, /leave the checkbox open/u, "a step that cannot be done stays open");
});

test("rule-state reports and writes nothing", () => {
  const state = body("rule-state");

  assert.match(state, /`rule_tool_state`/u);
  assert.match(state, /present its screen as it comes/u);
  assert.match(state, /A field the tool marks unknown stays unknown/u);
  assert.match(state, /do not start it unprompted/u);
  assert.equal(/rule_tool_next\b/u.test(state), false, "the state command advances nothing");
  assert.equal(/complete: true/u.test(state), false, "the state command ticks nothing");
});
