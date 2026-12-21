/**
 * @module test/core/agents/peers/pi-presence
 *
 * WS12-T2 and T5: the pi-intercom register answers where the transcript cannot.
 * A fake register covers a fresh busy record, a fresh idle record, a stale one,
 * a pruned pid, the five lookup tiers and the project scope.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { presenceOf, readPresence } from "../_pi-presence.js";
import { createPiAdapter } from "../_pi.js";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-presence-"));
const root = join(home, ".pi", "agent", "intercom");
const peers = join(root, "peers");

after(() => rmSync(home, { recursive: true, force: true }));

/** One register record, named by session so a case can rewrite it. */
function record(sessionId, fields = {}) {
  mkdirSync(peers, { recursive: true });
  writeFileSync(
    join(peers, `${sessionId}.json`),
    JSON.stringify({ protocol: 1, id: sessionId, sessionId, name: "peer", cwd: "/projects/a", pid: process.pid, busy: false, startedAt: 1, updatedAt: Date.now(), ...fields }),
    "utf8",
  );
}

test("a fresh record proves busy or idle, and the proof is the host event", () => {
  record("sess-busy", { busy: true, name: "worker" });
  record("sess-idle", { busy: false, name: "finished" });

  const adapter = createPiAdapter({ home });
  const busy = adapter.observe({ sessionId: "sess-busy" });
  const idle = adapter.observe({ sessionId: "sess-idle" });

  assert.equal(busy.state, "working");
  assert.equal(busy.proof, "hook", "the extension publishes the host's own start event");
  assert.equal(idle.state, "idle", "the gap WS2 left open, closed by the register");
  assert.equal(idle.proof, "hook");
});

test("a stale record is a suspicion, not a proof", () => {
  record("sess-stale", { busy: false, updatedAt: 1000 });

  const adapter = createPiAdapter({ home, now: () => 1_000_000 + 150_001 });
  const state = adapter.observe({ sessionId: "sess-stale" });

  assert.equal(state.state, "unknown", "a record nobody refreshed cannot prove idle");
  assert.equal(state.proof, "none");
});

test("a record whose pid is gone is dropped on read", () => {
  record("sess-dead", { pid: 999_999 });

  assert.equal(
    readPresence({ root }).some((entry) => entry.id === "sess-dead"),
    false,
  );
});

test("the lookup tiers are pi-intercom's own, and the project scopes them", () => {
  record("sess-tier", { name: "Video Engine", cwd: "/projects/a" });
  record("sess-other", { name: "Video Engine", cwd: "/projects/b" });
  record("sess-worker", { name: "API Worker", cwd: "/projects/a" });
  const records = readPresence({ root });

  assert.equal(presenceOf(records, { name: "video engine", projectDir: "/projects/a" }).record.id, "sess-tier");
  assert.equal(presenceOf(records, { sessionId: "sess-tier" }).record.name, "Video Engine");
  assert.equal(presenceOf(records, { name: "video eng", projectDir: "/projects/a" }).record.id, "sess-tier", "a fragment finds one session");
  assert.equal(presenceOf(records, { name: "api wor" }).record.id, "sess-worker");
  assert.equal(presenceOf(records, { name: "Video Engine" }).status, "ambiguous", "two projects, one name, no scope");
});

test("the adapter discovers through the register before it reads a transcript", () => {
  record("sess-live", { name: "live peer", cwd: "/projects/live" });

  const found = createPiAdapter({ home }).discover({ name: "live peer", projectDir: "/projects/live" });
  const missing = createPiAdapter({ home }).discover({ name: "live peer", projectDir: "/projects/elsewhere" });

  assert.equal(found.status, "found");
  assert.equal(found.session.sessionId, "sess-live");
  assert.equal(found.session.projectDir, "/projects/live", "the record carries the project, so the scope holds");
  assert.equal(missing.status, "none", "a name in another project is not this project's peer");
});

test("a worker argv is an array, with a caller-chosen id and no invented flag", async () => {
  const { piWorkerArgv } = await import("../_pi-spawn.js");

  const oneShot = piWorkerArgv({ sessionId: "intercom-backend", name: "intercom backend", prompt: "read the ledger" });
  const rpc = piWorkerArgv({ mode: "rpc", sessionId: "intercom-qa", tools: "read,bash" });

  assert.equal(oneShot.ok, true);
  assert.deepEqual(oneShot.args.slice(0, 4), ["--session-id", "intercom-backend", "--name", "intercom backend"]);
  assert.ok(oneShot.args.includes("--print"), "a one-shot worker runs one prompt and exits");
  assert.equal(rpc.ok, true);
  assert.ok(rpc.args.includes("rpc"), "an rpc worker stays alive");
  assert.ok(!rpc.args.includes("--print"));

  const invented = piWorkerArgv({ sessionId: "w", prompt: "x", extraFlags: ["--worktree"] });
  const badId = piWorkerArgv({ sessionId: "not valid id", prompt: "x" });
  const rpcWithPrompt = piWorkerArgv({ mode: "rpc", sessionId: "w", prompt: "x" });

  assert.equal(invented.ok, false, "pi has no worktree flag");
  assert.match(invented.reasons.join(" "), /--worktree/u);
  assert.equal(badId.ok, false);
  assert.equal(rpcWithPrompt.ok, false, "an rpc worker takes its prompt on stdin");
});
