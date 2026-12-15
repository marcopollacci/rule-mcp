/**
 * After rule-mcp writes, the graph is stale until TokenSave is told.
 *
 * `syncIndex` is the adapter's write-side counterpart: incremental sync when a
 * graph exists, a silent no-op when it does not, and a reported reason when the
 * binary refuses. It never throws, because a stale index is a degraded read,
 * not a failed write.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { DEFAULT_SYNC_TIMEOUT_MS, syncIndex } from "../_sync.js";

const available = () => ({ available: true });
const absent = () => ({ available: false });

test("no graph means no spawn and no failure", async () => {
  let called = false;
  const result = await syncIndex("/tmp/x", { probe: absent, exec: () => (called = true) });

  assert.equal(called, false, "a project without a graph must not pay for a subprocess");
  assert.equal(result.synced, false);
  assert.equal(result.reason, "unavailable");
});

test("a graph is synced incrementally in the project", async () => {
  const calls = [];
  const result = await syncIndex("/tmp/x", {
    probe: available,
    exec: (file, args, options) => calls.push({ file, args, options }),
  });

  assert.equal(result.synced, true);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ["sync"], "incremental sync, not a rebuild");
  assert.equal(calls[0].options.cwd, "/tmp/x");
});

test("a refusing binary reports why instead of throwing", async () => {
  const result = await syncIndex("/tmp/x", {
    probe: available,
    exec: () => {
      throw Object.assign(new Error("exited"), { stderr: "index locked" });
    },
  });

  assert.equal(result.synced, false);
  assert.match(result.reason, /index locked/);
  assert.equal(result.inProgress, true);
});

test("the env switch disables the call entirely", async () => {
  const previous = process.env.RULE_MCP_NO_TOKENSAVE;
  process.env.RULE_MCP_NO_TOKENSAVE = "1";

  try {
    const result = await syncIndex("/tmp/x", {
      probe: available,
      exec: () => {
        throw new Error("must not run");
      },
    });

    assert.equal(result.synced, false);
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_NO_TOKENSAVE;
    } else {
      process.env.RULE_MCP_NO_TOKENSAVE = previous;
    }
  }
});

test("the automatic sync is capped at five minutes", async () => {
  const calls = [];

  await syncIndex("/tmp/x", { probe: available, exec: (file, args, options) => calls.push(options) });

  assert.equal(DEFAULT_SYNC_TIMEOUT_MS, 300_000, "a first sync builds the whole graph, and 120s cut it mid-write");
  assert.equal(calls[0].timeout, 300_000, "the cap reaches the child process");
});

test("concurrent write notifications share a queued sync that covers both writes", async () => {
  let runs = 0;
  const { promise: firstRun, resolve: release } = Promise.withResolvers();
  const options = { probe: available, exec: () => (++runs === 1 ? firstRun : undefined) };

  const first = syncIndex("/tmp/coalesced", options);
  const second = syncIndex("/tmp/coalesced", options);
  const third = syncIndex("/tmp/coalesced", options);
  assert.equal(runs, 1);
  release();

  assert.equal((await first).synced, true);
  assert.equal((await second).synced, true);
  assert.equal((await third).synced, true);
  assert.equal(runs, 2);
});
