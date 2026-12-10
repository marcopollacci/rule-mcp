/**
 * @module test/core/agents/peers/contract
 *
 * WS1-T2 to WS1-T6, as unit cases: the closed sets, the builders an adapter
 * answers with, the validator, and the registry that refuses an unknown host by
 * naming the outbox instead of guessing a channel.
 */

import { strict as assert } from "node:assert";
import test from "node:test";

import { OUTBOX } from "../../_intercom-hosts.js";
import { EXECUTORS, PROOFS, STATES, adapterProblems, unsupportedFor } from "../_contract.js";
import { adapterFor, createAdapterRegistry } from "../_registry.js";

/** The smallest adapter that satisfies the contract. */
const minimal = {
  host: "minimal",
  discover: () => ({ status: "none" }),
  observe: () => ({ state: "unknown", proof: "none", lastTurn: null }),
  deliver: () => ({ executor: "model", instruction: "send it" }),
  wake: () => ({ executor: "model", instruction: "poll for idle" }),
  capabilities: () => ({ deliver: { executor: "model" } }),
};

test("the states and proofs are closed sets", () => {
  assert.deepEqual([...STATES], ["working", "idle", "unknown"]);
  assert.deepEqual([...PROOFS], ["hook", "transcript", "none"]);
  assert.deepEqual([...EXECUTORS], ["model", "server", "hook", "unsupported"], "a host hook is an executor: it pulls at its own event");
});

test("a complete adapter has no problems, and a broken one names each", () => {
  assert.deepEqual(adapterProblems(minimal), []);

  const noHost = adapterProblems({ ...minimal, host: "" });
  assert.ok(
    noHost.some((problem) => problem.includes("host")),
    "an adapter without a host is refused",
  );

  const noDiscover = adapterProblems({ ...minimal, discover: undefined });
  assert.ok(noDiscover.some((problem) => problem.includes("discover")));

  const noObserve = adapterProblems({ ...minimal, observe: undefined });
  assert.ok(noObserve.some((problem) => problem.includes("observe")));

  const noDeliver = adapterProblems({ ...minimal, deliver: undefined });
  assert.ok(noDeliver.some((problem) => problem.includes("deliver")));

  const noCapabilities = adapterProblems({ ...minimal, capabilities: undefined });
  assert.ok(noCapabilities.some((problem) => problem.includes("capabilities")));
});

test("an unsupported capability names the outbox the fallback uses", () => {
  const answer = unsupportedFor("devin");

  assert.equal(answer.executor, "unsupported");
  assert.match(answer.reason, /devin/);
  assert.ok(answer.reason.includes(OUTBOX), "a host with no adapter is sent to the file ledger");
});

test("the registry resolves a registered host and answers nothing for the rest", () => {
  const registry = createAdapterRegistry({ adapters: [minimal] });

  assert.equal(adapterFor(registry, "minimal"), minimal);
  assert.equal(adapterFor(registry, "claude"), null);
  assert.deepEqual(registry.hosts(), ["minimal"]);
});

test("an adapter that fails validation is refused at registration with its reasons", () => {
  assert.throws(() => createAdapterRegistry({ adapters: [{ host: "broken" }] }), /discover/);
});
