/**
 * @module test/tokensave/memory
 *
 * Contract for the optional session memory: a mirror is a no-op without a
 * graph, and both calls map to their TokenSave tools.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { recordDecision, recordDecisionAsync, sessionRecall } from "../_memory.js";

test("recordDecision reports unavailable without a graph", () => {
  const result = recordDecision("/tmp/none", { text: "use JWT" }, { probe: () => ({ available: false }) });

  assert.equal(result.ok, false);
});

test("recordDecision mirrors the decision when the graph answers", () => {
  const calls = [];
  const result = recordDecision(
    "/tmp/p",
    { text: "use JWT", reason: "legal", files: ["a.js"], tags: ["security"] },
    {
      probe: () => ({ available: true }),
      client: (tool, args) => {
        calls.push({ tool, args });

        return { ok: true, value: {} };
      },
    },
  );

  assert.equal(result.ok, true);
  assert.equal(calls[0].tool, "record_decision");
  assert.equal(calls[0].args.text, "use JWT");
});

test("sessionRecall returns the payload or null", async () => {
  const recalled = await sessionRecall("/tmp/p", { query: "auth" }, { probe: () => ({ available: true }), client: () => ({ ok: true, value: { decisions: [] } }) });

  assert.deepEqual(recalled, { decisions: [] });
  assert.equal(await sessionRecall("/tmp/none", {}, { probe: () => ({ available: false }) }), null);
});

test("recordDecisionAsync mirrors a decision and reports the unavailable arms", async () => {
  assert.equal((await recordDecisionAsync("/tmp/none", { text: "x" }, { probe: () => ({ available: false }) })).unavailable, true);
  assert.equal((await recordDecisionAsync("/tmp/p", { text: "" }, { probe: () => ({ available: true }) })).unavailable, true);

  const calls = [];
  const result = await recordDecisionAsync(
    "/tmp/p",
    { text: "use JWT" },
    {
      probe: () => ({ available: true }),
      client: async (tool, args) => {
        calls.push({ tool, args });
        return { ok: true, value: {} };
      },
    },
  );
  assert.equal(result.ok, true);
  assert.equal(calls[0].tool, "record_decision");

  const failed = await recordDecisionAsync(
    "/tmp/p",
    { text: "use JWT" },
    { probe: () => ({ available: true }), client: async () => ({ ok: false, unavailable: true, error: "boom" }) },
  );
  assert.equal(failed.error, "boom");
});

test("recordDecision and sessionRecall return the failed client arm", async () => {
  assert.deepEqual(recordDecision("/tmp/p", { text: "x" }, { probe: () => ({ available: true }), client: () => ({ ok: false, error: "boom" }) }), {
    ok: false,
    unavailable: true,
    error: "boom",
  });
  assert.equal(await sessionRecall("/tmp/p", {}, { probe: () => ({ available: true }), client: async () => ({ ok: false }) }), null);
});
