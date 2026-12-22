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

test("the pi extension pulls at the input event without a shell hook, and the record names that event", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { piExtension } = await import("../../../../cli/install/_hook-writers-pi.js");
  const { runGuard } = await import("../../../../cli/guard/index.js");
  const team = await import("../../../team/index.js");
  const { readTurn } = await import("../../../session/_turns.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-pull-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  try {
    const source = piExtension("rule-mcp");

    assert.match(source, /pi\.on\("input"/u, "the documented pi event carries the pull");
    assert.match(source, /via: "input"/u, "the extension tells the guard which event proved the read");

    const repository = join(home, "repo");

    team.createTeam({
      repository,
      id: "t-pi",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "pi-worker", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
    });
    team.bindMember({ repository, teamId: "t-pi", name: "pi-worker", host: "pi", runtime: "local", sessionId: "sess-pi-1" });

    const record = team.readTeam(repository, "t-pi");
    team.writeTeam(repository, {
      ...record,
      members: record.members.map((member) => ({ ...member, items: [team.item({ id: "itm_pi", kind: "assignment", text: "read WS12-T2" })] })),
    });

    let out = "";

    await runGuard("prompt-submit", {
      payload: { session_id: "sess-pi-1", cwd: repository, via: "input", text: "continue" },
      write: (text) => (out += text),
    });

    const answer = JSON.parse(out);

    assert.match(answer.hookSpecificOutput.additionalContext, /itm_pi \(assignment\): read WS12-T2/u, "the owed item arrives as context");

    const turn = readTurn(repository, "sess-pi-1");

    assert.equal(turn.source, "prompt-submit");
    assert.equal(turn.via, "input", "the record names the pi event that proved the read");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("a non-member and an empty inbox pass through with the pi input event", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { runGuard } = await import("../../../../cli/guard/index.js");
  const team = await import("../../../team/index.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-pass-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  try {
    const repository = join(home, "repo");
    const run = async (sessionId) => {
      let out = "";

      await runGuard("prompt-submit", { payload: { session_id: sessionId, cwd: repository, via: "input", text: "hi" }, write: (text) => (out += text) });

      return JSON.parse(out).hookSpecificOutput.additionalContext ?? "";
    };

    assert.doesNotMatch(await run("sess-stranger"), /Intercom has pending items/u, "a non-member gets no ledger context");

    team.createTeam({
      repository,
      id: "t-empty",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "pi-worker", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
    });
    team.bindMember({ repository, teamId: "t-empty", name: "pi-worker", host: "pi", runtime: "local", sessionId: "sess-pi-empty" });

    assert.doesNotMatch(await run("sess-pi-empty"), /Intercom has pending items/u, "an empty inbox gets no ledger context");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("ack ok, queued hold and a reply at settle are three outcomes, and none of them is completion", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { sendOutcome } = await import("../_pi-intercom-run.js");
  const team = await import("../../../team/index.js");
  const { assignStep } = await import("../../../../tools/team/_assign.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-ack-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  try {
    const repository = join(home, "repo");

    team.createTeam({
      repository,
      id: "t-ack",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "pi-worker", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
    });
    team.bindMember({ repository, teamId: "t-ack", name: "pi-worker", host: "pi", runtime: "local", sessionId: "sess-pi-ack" });
    assignStep({ repository, teamId: "t-ack", caller: "pi-lead-1", member: "pi-worker", plan: "_intercom-team.md", step: "WS12-T3" });

    const record = team.readTeam(repository, "t-ack");
    team.writeTeam(repository, {
      ...record,
      members: record.members.map((member) => ({
        ...member,
        items: [team.item({ id: "itm_ack", kind: "assignment", text: "read WS12-T3", plan: "_intercom-team.md", step: "WS12-T3" })],
      })),
    });

    const deliverWith = (send) => createPiAdapter({ home, send }).deliver({ name: "pi-worker", sessionId: "sess-pi-ack" }, { id: "itm_ack", text: "read itm_ack" }).run();
    const ack = deliverWith(() => ({ accepted: true, envelopeId: "itm_ack", queued: false, reason: null }));
    const hold = deliverWith(() => ({ accepted: true, envelopeId: "itm_ack", queued: true, reason: null }));
    const reply = deliverWith(() =>
      sendOutcome({ status: 0, stdout: JSON.stringify({ ok: true, envelopeId: "itm_ack", queued: false, reply: "done reading", replyTo: "itm_ack" }) }),
    );

    assert.equal(ack.accepted, true);
    assert.equal(ack.queued, false);
    assert.equal(ack.reply, undefined, "an ack is not a reply");
    assert.equal(hold.accepted, true);
    assert.equal(hold.queued, true, "a queued hold is its own outcome");
    assert.equal(reply.accepted, true);
    assert.equal(reply.reply, "done reading", "the reply at settle is recorded separately");
    assert.equal(reply.replyTo, "itm_ack");
    assert.notDeepEqual(ack, hold);
    assert.notDeepEqual(hold, reply);
    assert.equal(team.readTeam(repository, "t-ack").members[0].items[0].state, "pending", "no delivery outcome moves the item");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("only an explicit acknowledge or a lead tick completes the item", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const team = await import("../../../team/index.js");
  const { assignStep } = await import("../../../../tools/team/_assign.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-tick-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  try {
    const repository = join(home, "repo");

    team.createTeam({
      repository,
      id: "t-tick",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "pi-worker", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
    });
    team.bindMember({ repository, teamId: "t-tick", name: "pi-worker", host: "pi", runtime: "local", sessionId: "sess-pi-tick" });
    assignStep({ repository, teamId: "t-tick", caller: "pi-lead-1", member: "pi-worker", plan: "_intercom-team.md", step: "WS12-T3" });

    const record = team.readTeam(repository, "t-tick");
    team.writeTeam(repository, {
      ...record,
      members: record.members.map((member) => ({
        ...member,
        items: [team.item({ id: "itm_tick", kind: "assignment", text: "read WS12-T3", plan: "_intercom-team.md", step: "WS12-T3" })],
      })),
    });

    assert.equal(team.readTeam(repository, "t-tick").members[0].items[0].state, "pending");
    assert.equal(team.acknowledgeItems({ repository, teamId: "t-tick", caller: "sess-pi-tick", ids: ["itm_tick"] }).ok, true);
    assert.equal(team.readTeam(repository, "t-tick").members[0].items[0].state, "acknowledged", "the explicit acknowledge is the only path to acknowledged");
    assert.equal(team.completeItemsFor({ repository, step: "WS12-T3" }).closed, 1);
    assert.equal(team.readTeam(repository, "t-tick").members[0].items[0].state, "completed", "the lead tick is the only path to completed");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

/** One temp home with a pi session file and, when asked, a registry record. */
function piHome(projectDir, sessionId, register) {
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-honest-"));

  homes.push(home);
  const sessions = join(home, ".pi", "agent", "sessions", slug(projectDir));

  mkdirSync(sessions, { recursive: true });
  writeFileSync(
    join(sessions, `${sessionId}.jsonl`),
    [
      row({ type: "session", version: 3, id: sessionId, timestamp: "2026-12-07T12:00:00.000Z", cwd: projectDir }),
      row({ type: "session_info", name: "peer", timestamp: "2026-12-07T12:00:00.000Z" }),
    ].join("\n") + "\n",
    "utf8",
  );

  if (register) {
    const peers = join(home, ".pi", "agent", "intercom", "peers");

    mkdirSync(peers, { recursive: true });
    writeFileSync(
      join(peers, `${sessionId}.json`),
      JSON.stringify({ protocol: 1, id: sessionId, sessionId, name: "peer", cwd: projectDir, pid: process.pid, busy: false, updatedAt: register.updatedAt }),
      "utf8",
    );
  }

  return home;
}

test("a missing registry record answers unknown with no age, never ended", () => {
  const home = piHome("/projects/honest", "sess-missing", null);
  const state = createPiAdapter({ home, now: () => 1_000_000 }).observe({ sessionId: "sess-missing", projectDir: "/projects/honest" });

  assert.equal(state.state, "unknown");
  assert.equal("age" in state, false, "no record means no age to report");
  assert.notEqual(state.state, "ended", "silence is not an end event");
});

test("a stale registry record answers unknown with its age, never ended", () => {
  const home = piHome("/projects/honest", "sess-stale", { updatedAt: 1000 });
  const state = createPiAdapter({ home, now: () => 1_000_000 }).observe({ sessionId: "sess-stale", projectDir: "/projects/honest" });

  assert.equal(state.state, "unknown");
  assert.equal(state.age, 999_000, "the record age travels with the answer");
  assert.notEqual(state.state, "ended");
});

test("an explicit end event still sets ended", async () => {
  const { recordTurn } = await import("../../../session/_turns.js");
  const stateHome = mkdtempSync(join(tmpdir(), "rule-mcp-pi-ended-state-"));
  const previous = process.env.RULE_MCP_HOME;

  homes.push(stateHome);
  process.env.RULE_MCP_HOME = stateHome;

  try {
    const home = piHome("/projects/ended", "sess-ended", null);

    recordTurn("session-end", { session_id: "sess-ended", cwd: "/projects/ended" });

    const state = createPiAdapter({ home }).observe({ sessionId: "sess-ended", projectDir: "/projects/ended" });

    assert.equal(state.state, "ended", "an explicit event is the only thing that says ended");
    assert.equal(state.proof, "hook");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
  }
});
