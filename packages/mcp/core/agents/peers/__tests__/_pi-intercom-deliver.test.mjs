/**
 * @module test/core/agents/peers/pi-intercom-deliver
 *
 * WS12-T3 and the condition WS12-T9 waited on: the pi adapter delivers through
 * the server, over the CLI the extension ships, and a refusal is reported as a
 * refusal instead of being promoted to a delivery.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

const { createPiAdapter } = await import("../_pi.js");

/** An adapter whose send is a fixture, so no host binary runs. */
const mount = (send) => createPiAdapter({ home: "/tmp/none", send });

test("the pi adapter delivers through the server, and says why when it cannot", () => {
  const accepted = mount(() => ({ accepted: true, envelopeId: "itm_0007", queued: false, reason: null }));
  const refused = mount(() => ({ accepted: false, envelopeId: null, queued: false, reason: "no live peer answers to that name" }));

  const delivered = accepted.deliver({ name: "video engine", sessionId: "s" }, { text: "read item itm_0007", id: "itm_0007" });

  assert.equal(delivered.executor, "server", "the server makes the call, not the model");
  assert.equal(delivered.run().envelopeId, "itm_0007");
  assert.equal(accepted.capabilities().deliver.executor, "server", "and the capability row says so");

  const refusedDelivery = refused.deliver({ name: "video engine", sessionId: "s" }, { text: "x" });

  assert.equal(refusedDelivery.executor, "unsupported", "a refusal is not promoted to a delivery");
  assert.match(refusedDelivery.reason, /no live peer/u, "the upstream reason survives");
  assert.equal(refused.deliver({ sessionId: "s" }, { text: "x" }).executor, "unsupported", "a peer with no name cannot be addressed");
});

test("the ledger item is the idempotency key handed to the command", () => {
  const sent = [];
  const adapter = mount((call) => {
    sent.push(call);

    return { accepted: true, envelopeId: call.id ?? null, queued: false, reason: null };
  });

  adapter.deliver({ name: "video engine", sessionId: "s" }, { text: "read it", id: "itm_0009", kind: "command" });

  assert.deepEqual(sent, [{ to: "video engine", text: "read it", id: "itm_0009", kind: "command" }], "the name addresses, the id de-duplicates, the kind rides along");
});
