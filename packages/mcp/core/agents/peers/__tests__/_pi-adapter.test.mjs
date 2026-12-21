/**
 * @module test/core/agents/peers/pi
 *
 * WS2: pi on the contract. The mount writes real session files under a
 * temporary home, so the conformance suite runs against the same reader the
 * sidecar uses. The two fixtures in `fixtures/` carry the call-id shapes a real
 * pi session writes, with synthetic text.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";

import { createPiAdapter, readSessionAt, stateFromRows } from "../_pi.js";
import { rows } from "../../_peer-rows.js";
import { conformance, fixture } from "./_conformance.fixture.mjs";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const homes = [];

after(() => {
  for (const home of homes) {
    rmSync(home, { recursive: true, force: true });
  }
});

/** The project slug pi writes, for a project directory. */
const slug = (projectDir) => `--${projectDir.replace(/^\//, "").replaceAll("/", "-")}--`;

/** One JSON row. */
const row = (value) => JSON.stringify(value);

/** The rows one fixture session becomes, in pi's own field names. */
function rowsOf(session) {
  const at = (n) => `2026-12-07T12:00:0${n}.000Z`;
  const lines = [
    row({ type: "session", version: 3, id: session.sessionId, timestamp: at(0), cwd: session.projectDir }),
    row({ type: "session_info", name: session.name, timestamp: at(0) }),
  ];

  for (const turn of session.turns) {
    lines.push(row({ type: "message", message: { role: "user", content: [{ type: "text", text: turn.prompt }] } }));

    if (turn.answer !== null) {
      lines.push(row({ type: "message", message: { role: "assistant", content: [{ type: "text", text: turn.answer }] } }));
    }
  }

  for (const id of session.calls) {
    lines.push(row({ type: "message", message: { role: "assistant", content: [{ type: "toolCall", id, name: "bash", arguments: {} }] } }));
  }

  for (const id of session.results) {
    lines.push(row({ type: "message", message: { role: "toolResult", toolCallId: id, toolName: "bash", content: [] } }));
  }

  return lines.join("\n") + "\n";
}

/** A fresh home holding these sessions, and an adapter over it. */
function mount(sessions) {
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-peer-"));

  homes.push(home);

  for (const session of sessions) {
    const dir = join(home, ".pi", "agent", "sessions", slug(session.projectDir));

    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${session.sessionId}.jsonl`), rowsOf(session), "utf8");
  }

  // The seam the conformance suite needs: a delivery is a spawn of the
  // installed `pi-intercom`, and a test does not run the host's binary.
  const send = () => ({ accepted: true, refused: false, envelopeId: "itm_0001", queued: false, reason: null, exit: 0, args: [] });

  return createPiAdapter({ home, send });
}

for (const testCase of conformance({ mount })) {
  test(testCase.name, testCase.run);
}

test("a real session file pins the call ids, and one result closes one call", () => {
  const open = readSessionAt(join(fixtures, "pi-call-open.jsonl"));
  const closed = readSessionAt(join(fixtures, "pi-call-closed.jsonl"));

  assert.equal(open.sessionId, "sess-open", "the header names the session");
  assert.equal(open.projectDir, "/projects/a", "and the project it belongs to");
  assert.equal(stateFromRows(rows(open.file)), "working", "call_b has no result, so the peer is inside a tool");
  assert.equal(stateFromRows(rows(closed.file)), "unknown", "every call id has its result, so nothing is provable");
});

test("a result closes only the call it names", () => {
  const entries = rows(join(fixtures, "pi-call-open.jsonl"));
  const before = stateFromRows(entries.slice(0, -1));

  assert.equal(before, "working", "two open calls are still one working state");
  assert.equal(stateFromRows(entries), "working", "closing call_a leaves call_b open");
});

test("the server makes the delivery, and wake stays a model instruction", () => {
  const adapter = mount([fixture({ name: "video engine", turns: [{ prompt: "build it", answer: null }] })]);
  const deliver = adapter.deliver({ sessionId: "session-1", name: "video engine" }, { text: "read ledger item itm_0001", id: "itm_0001" });
  const wake = adapter.wake();

  assert.equal(deliver.executor, "server", "pi-intercom sends by name, so the server makes the call");
  assert.equal(typeof deliver.run, "function", "and hands back the call it would make");
  assert.equal(deliver.run().envelopeId, "itm_0001", "the ledger item is the idempotency key");
  assert.equal(wake.executor, "model");
  assert.match(wake.instruction, /intercom_peers/);
});

test("the capability rows keep a notice apart from an activation", () => {
  const report = mount([]).capabilities();

  assert.equal(report.deliver.executor, "server", "delivery is the CLI the extension ships");
  assert.equal(report.wake.executor, "model", "a nudge is still an instruction the model acts on");
  assert.equal(report.activate.executor, "hook", "a delivery starts the idle child's turn; the server cannot start one, so the host does (WS12-T12)");
  assert.equal(report.pull.executor, "hook", "the generated extension injects at input and asks at settle (WS4-T7)");
});

test("a name two sessions answer to in one project is refused, not guessed", () => {
  const adapter = mount([fixture({ sessionId: "one", name: "twin", projectDir: "/projects/a" }), fixture({ sessionId: "two", name: "twin", projectDir: "/projects/a" })]);
  const result = adapter.discover({ name: "twin", projectDir: "/projects/a" });

  assert.equal(result.status, "ambiguous");
  assert.equal(result.candidates.length, 2);
});

test("a pi worker reserves the caller-chosen session id and binds the name from --name or PI_INTERCOM_NAME", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { piWorkerSpawn } = await import("../_pi-spawn.js");
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-pi-reserve-"));

  try {
    const named = piWorkerSpawn({ sessionId: "intercom-backend", name: "intercom backend", prompt: "read the ledger", root });

    assert.equal(named.ok, true);
    assert.deepEqual(named.args.slice(0, 4), ["--session-id", "intercom-backend", "--name", "intercom backend"], "the id and the name are chosen before the process starts");
    assert.equal(named.env.PI_INTERCOM_NAME, "intercom backend", "the extension reads the same name from the environment");

    const anonymous = piWorkerSpawn({ sessionId: "intercom-qa", prompt: "read the ledger", root });

    assert.equal(anonymous.ok, true);
    assert.equal(anonymous.args.includes("--name"), false);
    assert.equal("PI_INTERCOM_NAME" in anonymous.env, false, "no name, no environment name");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a second live pi process claiming the same session id is refused, naming the id", async () => {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { piWorkerSpawn } = await import("../_pi-spawn.js");
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-pi-live-"));
  const peers = join(root, "peers");

  try {
    mkdirSync(peers, { recursive: true });
    writeFileSync(
      join(peers, "intercom-live.json"),
      JSON.stringify({
        protocol: 1,
        id: "intercom-live",
        sessionId: "intercom-live",
        name: "live worker",
        cwd: "/projects/a",
        pid: process.pid,
        busy: false,
        updatedAt: Date.now(),
      }),
      "utf8",
    );

    const refused = piWorkerSpawn({ sessionId: "intercom-live", name: "second worker", prompt: "read the ledger", root });

    assert.equal(refused.ok, false);
    assert.match(refused.reasons.join(" "), /intercom-live/u, "the refusal names the id");
    assert.match(refused.reasons.join(" "), /live/u);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a stale pi record does not block a new reservation, only a live one", async () => {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { piReservationRefusal, piWorkerSpawn } = await import("../_pi-spawn.js");
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-pi-stale-"));
  const peers = join(root, "peers");
  const now = 1_000_000;

  try {
    mkdirSync(peers, { recursive: true });
    writeFileSync(
      join(peers, "intercom-stale.json"),
      JSON.stringify({ protocol: 1, id: "intercom-stale", sessionId: "intercom-stale", name: "old worker", cwd: "/projects/a", pid: process.pid, busy: false, updatedAt: 1000 }),
      "utf8",
    );

    assert.equal(piReservationRefusal({ root, sessionId: "intercom-stale", now }), null, "a stale record is a suspicion, not a live holder");
    assert.equal(piWorkerSpawn({ sessionId: "intercom-stale", prompt: "read the ledger", root, now }).ok, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
