/**
 * @module test/core/agents/peers/fake-adapter
 *
 * WS1-T1: a fake adapter passes the conformance suite. It is the reference a
 * real adapter is measured against, so it implements the contract and nothing
 * else: no files, no socket, no host.
 */

import { strict as assert } from "node:assert";
import test from "node:test";

import { adapterFor, createAdapterRegistry } from "../_registry.js";
import { ambiguous, found, modelDelivery, none, observed, unsupportedCapability } from "../_contract.js";
import { conformance, fixture } from "./_conformance.fixture.mjs";

/** Pending call ids: a call with no result is still open. */
const openCalls = (session) => session.calls.filter((id) => !session.results.includes(id));

/** The last turn, or null when the session has none. */
const lastTurnOf = (session) => session.turns.at(-1) ?? null;

/** An adapter over an in-memory session list. */
function fakeAdapter(sessions) {
  return {
    host: "fake",
    discover({ name, projectDir }) {
      const wanted = String(name ?? "")
        .trim()
        .toLowerCase();
      const hits = sessions.filter((session) => session.projectDir === projectDir && session.name.toLowerCase() === wanted);

      if (hits.length === 1) {
        return found(hits[0]);
      }

      if (hits.length > 1) {
        return ambiguous(hits);
      }

      return none("no session in this project carries that name");
    },
    observe({ sessionId }) {
      const session = sessions.find((candidate) => candidate.sessionId === sessionId);

      if (!session) {
        return observed("unknown", "none", { lastTurn: null });
      }

      if (openCalls(session).length > 0) {
        return observed("working", "transcript", { lastTurn: lastTurnOf(session), batchId: session.batchId });
      }

      if (session.hookState === "idle" || session.hookState === "working") {
        return observed(session.hookState, "hook", { lastTurn: lastTurnOf(session) });
      }

      return observed("unknown", "none", { lastTurn: lastTurnOf(session) });
    },
    deliver(session, item) {
      const target = sessions.find((candidate) => candidate.sessionId === session.sessionId);
      const name = target?.name ?? "the peer";

      return modelDelivery(`Send \`intercom_send\` to "${name}" with: ${item.text}`);
    },
    wake() {
      return modelDelivery("Run `intercom_peers` until the peer reports idle, then deliver");
    },
    capabilities() {
      return {
        discover: { executor: "server" },
        observe: { executor: "server" },
        deliver: { executor: "model" },
        wake: { executor: "model" },
        activate: unsupportedCapability("nothing starts an idle fake session"),
      };
    },
  };
}

const mount = (sessions) => fakeAdapter(sessions);

for (const testCase of conformance({ mount })) {
  test(testCase.name, testCase.run);
}

test("a pair on two hosts observes through the peer's own adapter", async () => {
  const mine = fakeAdapter([fixture({ host: "fake", sessionId: "mine", name: "video engine" })]);
  const theirs = { ...fakeAdapter([fixture({ host: "other", sessionId: "theirs", name: "api" })]), host: "other" };
  const registry = createAdapterRegistry({ adapters: [mine, theirs] });

  assert.deepEqual(registry.hosts(), ["fake", "other"], "each host has its own adapter");

  const peer = adapterFor(registry, "other");
  const state = await peer.observe({ sessionId: "theirs" });

  assert.equal(state.state, "unknown", "the peer's adapter answers for the peer's session");
  assert.equal(state.proof, "none");
});

test("a peer whose adapter sends with the model has no server-side send to call", async () => {
  const registry = createAdapterRegistry({ adapters: [fakeAdapter([fixture()])] });
  const delivery = adapterFor(registry, "fake").deliver({ sessionId: "session-1" }, { text: "read the ledger" });

  assert.equal(delivery.executor, "model", "delivery is a model instruction until a server send exists");
  assert.equal("run" in delivery, false, "there is no function for the server to invoke");
});

test("the same mount answers every case, so the suite is reusable", async () => {
  const registry = createAdapterRegistry({ adapters: [fakeAdapter([fixture()])] });
  const adapter = adapterFor(registry, "fake");

  assert.equal(adapter.host, "fake", "a registered host resolves to its adapter");
  assert.equal(adapterFor(registry, "claude"), null, "a host with no adapter resolves to nothing");
});
