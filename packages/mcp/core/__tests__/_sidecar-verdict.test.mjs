/**
 * @module test/sidecar-verdict
 *
 * WS4 of the intercom sidecar plan: what the sidecar reads, and the shape of what
 * it writes back.
 *
 * Three claims, because each one was a failure in a real run: the unit of review
 * is the peer's last finished batch and not its whole history, a verdict carries
 * a batch, the gate that was run and one instruction, and nothing outside
 * `docs/sidecar/` is written by this session.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { sidecarBody } from "../agents/commands/_bodies-sidecar.js";
import { OUTBOX } from "../agents/_intercom-hosts.js";

const body = sidecarBody({ personas: ["security"], hosts: ["pi", "claude"] });
/** The body as a reader hears it: a sentence is one sentence, not one line. */
const flat = body.replaceAll(/\s+/gu, " ");

test("the verdict carries three things, and the body states them once", () => {
  assert.match(flat, /batch:/u, "the batch is named");
  assert.match(flat, /gate:/u, "the gate command is named");
  assert.match(flat, /next:/u, "one instruction is named");
  assert.match(flat, /One message per batch/u, "one message carries one batch");
  assert.ok(flat.indexOf("batch:") < body.indexOf("gate:"), "the batch comes first");
  assert.ok(flat.indexOf("gate:") < body.indexOf("next:"), "the instruction comes last");
});

test("the unit of review is the peer's last finished batch, never its whole history", () => {
  assert.match(flat, /last finished batch/u);
  assert.match(flat, /never its whole (conversation|history)/u, "the history is explicitly out of scope");
  assert.match(flat, /the prompts it received and the tree it left/u, "what the reader has is prompts and a tree");
});

test("the only path the sidecar writes is the outbox, and the body says so", () => {
  assert.match(flat, /You write nothing/u, "writing no artifact is the first rule");
  assert.match(flat, /Nothing outside `docs\/sidecar\/` is written by this session/u, "the one exception is bounded");
  assert.ok(flat.includes(`\`${OUTBOX}\``), "the exception is the named file");
  assert.doesNotMatch(flat, /write the fix|apply the fix/u, "the fix is the peer's work");
});

test("the body says which path carried the verdict, so a later reader can tell them apart", () => {
  assert.match(flat, /Say which path carried it/u, "the transport is part of the answer");
  assert.match(flat, /`SendMessage` or `intercom_send` for a channel/u, "a channel message names the channel");
  assert.match(flat, /quote the line you appended/u, "a file message quotes its own line");
});

test("the body says who performs the delivery, because a server-executed host hands back no instruction", () => {
  assert.match(flat, /The `deliver:` and `wake:` lines say who acts/u);
  assert.match(flat, /the server sends it and you only report the state/u, "a server executor is not an instruction");
  assert.match(flat, /Never invent a channel/u, "the rule survives either executor");
});
