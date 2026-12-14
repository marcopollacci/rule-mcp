/**
 * @module test/core/team/items
 *
 * WS4-T1, T2 and T9: an item is a kind with an id, an injection carries ids and
 * not instructions, a delivered item is not injected twice, and an item nobody
 * delivered after the window shows as undelivered with its age.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

// The acknowledgment test writes a team record, so the home is fixed for the
// whole file before any module reads it.
const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-items-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };

process.env.RULE_MCP_HOME = home;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { acknowledge, injectionFor, item, markDelivered, owedBy, UNDELIVERED_AFTER_MS } = await import("../_team-items.js");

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

const member = (items) => ({ name: "backend-a", items });

test("an item needs an id and one of the three kinds", () => {
  assert.throws(() => item({ id: " ", kind: "note" }), /needs an id/u);
  assert.throws(() => item({ id: "itm_1", kind: "rumor" }), /one of assignment, verdict, note/u);
  assert.equal(item({ id: "itm_1", kind: "assignment", text: "read WS1-T2" }).state, "pending");
});

test("an injection names the ids and says that reading it is not an acknowledgment", () => {
  const text = injectionFor([item({ id: "itm_1", kind: "assignment", text: "read WS1-T2\nsecond line" })]);

  assert.match(text, /itm_1 \(assignment\): read WS1-T2/u);
  assert.doesNotMatch(text, /second line/u, "only the first line travels in the context");
  assert.match(text, /is not an acknowledgment/u);
  assert.equal(injectionFor([]), "", "no items, no context");
});

test("a delivered item is not injected again, and an acknowledged one is not owed", () => {
  const first = markDelivered(member([item({ id: "itm_1", kind: "note", text: "x" })]));

  assert.deepEqual(
    owedBy(first).map((entry) => entry.state),
    ["delivered"],
  );
  assert.equal(owedBy(first).filter((entry) => entry.state === "pending").length, 0, "a second pull has nothing new to inject");

  const acknowledged = acknowledge(first, "itm_1").member;

  assert.deepEqual(owedBy(acknowledged), [], "a member that acknowledged the item owes nothing");
});

test("acknowledging an unknown id is refused with the id", () => {
  assert.match(acknowledge(member([]), "itm_9").reason, /holds no item itm_9/u);
});

test("an item nobody delivered after the window shows undelivered with its age", () => {
  const waiting = member([item({ id: "itm_1", kind: "verdict", text: "pass" })]);
  const later = Date.now() + UNDELIVERED_AFTER_MS + 1000;
  const [entry] = owedBy(waiting, later);

  assert.equal(entry.undelivered, true);
  assert.ok(entry.age > UNDELIVERED_AFTER_MS, "the age is what the screen prints");
  assert.equal(owedBy(waiting).at(0).undelivered, false, "inside the window it is simply pending");
});

test("a member acknowledges its own item, and the tool exposes the action", async () => {
  const { acknowledgeItems } = await import("../_pull.js");

  const bound = member([{ ...item({ id: "itm_3", kind: "note", text: "read me" }), state: "delivered" }]);
  const record = {
    id: "t-ack",
    repository: "/projects/ack",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ ...bound, name: "worker", role: "backend", host: "pi", sessionId: "sess-ack" }],
  };
  const { writeTeam } = await import("../_team-record.js");

  writeTeam("/projects/ack", record);

  const acknowledged = acknowledgeItems({ repository: "/projects/ack", teamId: "t-ack", caller: "sess-ack", ids: ["itm_3"] });

  assert.equal(acknowledged.ok, true);
  assert.equal(acknowledged.record.members[0].items[0].state, "acknowledged", "the item moved out of `delivered`");

  const stranger = acknowledgeItems({ repository: "/projects/ack", teamId: "t-ack", caller: "sess-other", ids: ["itm_3"] });

  assert.equal(stranger.ok, false);
  assert.match(stranger.reason, /not bound/u, "only the member holding the session may acknowledge");

  const unknown = acknowledgeItems({ repository: "/projects/ack", teamId: "t-ack", caller: "sess-ack", ids: ["nope"] });

  assert.equal(unknown.ok, false);
  assert.match(unknown.reason, /nope/u, "an unknown id is refused by name");
});
