/**
 * @module test/sidecar-orchestration
 *
 * The sidecar commands the peer and drives the plan forward one workstream at a
 * time. Inside a workstream it decides the next step itself; between
 * workstreams it stops at the human gate and waits for the human's word.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { sidecarBody } from "../agents/commands/_bodies-sidecar.js";

const body = sidecarBody({ personas: ["security"], hosts: ["pi", "claude"] });
/** The body as a reader hears it: a sentence is one sentence, not one line. */
const flat = body.replaceAll(/\s+/gu, " ");

test("the sidecar commands the peer and drives the plan, it does not only judge", () => {
  assert.match(flat, /sidecar commands the peer/u, "directing the peer is part of the role");
  assert.match(flat, /`rule_tool_next`/u, "the next step comes from the plan, not from memory");
});

test("the plan advances one workstream at a time", () => {
  assert.match(flat, /one workstream at a time/u, "a workstream is the unit of progress");
  assert.doesNotMatch(flat, /all workstreams at once/iu, "two workstreams never run together");
});

test("inside a workstream the sidecar drives development on its own", () => {
  assert.match(flat, /without asking the human/u, "no human turn per step inside a workstream");
  assert.match(flat, /peer works[\s\S]*verdict/u, "the loop is next, peer works, gate, verdict");
});

test("between workstreams the sidecar stops at the human gate", () => {
  assert.match(flat, /human gate/u, "the gate names the human");
  assert.match(flat, /[Nn]ever (open|start) the next workstream on your own/u, "the next workstream waits for the human");
});
