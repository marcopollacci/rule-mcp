/** Coverage edges for the peer adapters and their pure helpers. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { codexQueueArgv, queueOutcome } from "../_codex-queue.js";
import { lastTurnOf as codexLastTurn, readCodexSession } from "../_codex-session.js";
import { lastTurnOf as claudeLastTurn, nameOf, openCalls, readClaudeSession } from "../_claude-session.js";
import { createOpencodeAdapter } from "../_opencode.js";
import { runPiIntercomSend, sendOutcome } from "../_pi-intercom-run.js";
import { presenceOf, readPresence } from "../_pi-presence.js";
import { lastTurnOf as piLastTurn, stateFromRows } from "../_pi-state.js";
import { peerScreen } from "../../_peer-message.js";

const emptyApi = {
  sessions: async () => ({}),
  session: async () => ({ ok: false }),
  create: async () => ({ ok: false }),
  prompt: async () => ({}),
  interrupt: async () => ({}),
  permissions: async () => ({}),
};

test("opencode defaults, ambiguity and observe/claim fallbacks", async () => {
  const api = {
    ...emptyApi,
    sessions: async () => ({
      data: {
        data: [
          { id: "a", title: "same" },
          { id: "b", title: "same" },
          { id: "child", parentID: "a", title: "same" },
        ],
      },
    }),
    session: async (id) =>
      id === "bad"
        ? { ok: false }
        : id === "flat"
          ? { ok: true, data: { id: "flat", time: { busy: 0, idle: 1 } } }
          : { ok: true, data: { data: { id: "ok", title: "t", metadata: { intercom: { chat: "same" } }, time: { busy: 1, idle: 0 } } } },
  };
  const adapter = createOpencodeAdapter({ api });

  assert.equal((await adapter.discover({ name: "same" })).status, "ambiguous");
  assert.equal((await createOpencodeAdapter({ api: { ...emptyApi } }).discover()).status, "none");
  assert.equal((await adapter.observe()).state, "unknown");
  assert.equal((await adapter.observe({ sessionId: "bad" })).state, "unknown");
  assert.equal((await adapter.observe({ sessionId: "flat" })).state, "idle");
  assert.equal((await adapter.observe({ sessionId: "ok" })).state, "working");
  assert.equal((await adapter.claim({ id: "ok", title: "t" })).created, false);
  assert.equal(adapter.wake().executor, "unsupported");
});

test("opencode claim reports create failures and missing listings", async () => {
  const refused = createOpencodeAdapter({ api: { ...emptyApi, create: async () => ({ ok: false, data: { error: "no create" } }) } });
  const unlisted = createOpencodeAdapter({ api: { ...emptyApi, create: async () => ({ ok: true }) } });
  const noError = createOpencodeAdapter({ api: { ...emptyApi, create: async () => ({ ok: false }) } });

  assert.match((await refused.claim({ id: "new", title: "t" })).reason, /no create/u);
  assert.match((await unlisted.claim({ id: "new", title: "t" })).reason, /does not list/u);
  assert.equal((await noError.claim({ id: "new", title: "t" })).ok, false);
});

test("pi-intercom outcomes cover errors, exits and JSON shapes", () => {
  assert.equal(sendOutcome({ error: new Error("boom") }).refused, true);
  assert.equal(sendOutcome({ status: 0, stdout: "not json" }).accepted, false);
  assert.equal(sendOutcome({ status: 0, stdout: "[]" }).accepted, false);
  assert.deepEqual(sendOutcome({ status: 0, stdout: '{"ok":true,"refused":true,"queued":true,"envelopeId":"e"}' }), {
    accepted: true,
    refused: true,
    envelopeId: "e",
    queued: true,
    reason: null,
    exit: 0,
  });
  assert.deepEqual(sendOutcome({ status: 0, stdout: '{"ok":true}' }), { accepted: true, refused: false, envelopeId: null, queued: false, reason: null, exit: 0 });
  assert.equal(sendOutcome({ status: 3, stdout: '{"reason":"gone"}' }).reason, "gone");
  assert.equal(sendOutcome({ status: 1, stdout: '{"error":"bad"}' }).reason, "bad");
  assert.equal(sendOutcome({ status: 2, stdout: '{"refused":true}' }).reason, "the extension refused this command");
  assert.equal(sendOutcome({ status: 4, stderr: "\n  nope  \n" }).reason, "nope");
  assert.equal(sendOutcome({ status: 5 }).reason, "the command exited 5");
  assert.equal(runPiIntercomSend({}).accepted, false);
  const args = ["a", "b"];
  const result = runPiIntercomSend({ to: "peer", text: "hi", spawn: () => ({ status: 0, stdout: '{"ok":true}', stderr: "" }) });
  assert.equal(result.accepted, true);
  assert.ok(Array.isArray(args));
});

test("presence reads live records and matches tiers without guessing", () => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-presence-"));
  mkdirSync(join(root, "peers"), { recursive: true });
  writeFileSync(join(root, "peers", "a.json"), "{bad");
  writeFileSync(join(root, "peers", "b.json"), JSON.stringify({ id: "peer-a", name: "Alpha", cwd: "/x", pid: process.pid, updatedAt: 1 }));
  try {
    const records = readPresence({ root, now: 200_000, isAlive: () => true });
    assert.equal(records.length, 1);
    assert.equal(records[0].stale, true);
    assert.equal(readPresence({ root: join(root, "none") }).length, 0);
    assert.equal(presenceOf(records, { name: "alpha" }).status, "found");
    assert.equal(presenceOf(records, { sessionId: "peer-a" }).status, "found");
    assert.equal(presenceOf(records, { projectDir: "/x", name: "alp" }).status, "found");
    assert.equal(presenceOf(records, { name: "" }).status, "none");
    assert.equal(presenceOf(records, { name: "a" }).status, "found");
    assert.equal(presenceOf([...records, { ...records[0], id: "peer-b" }], { name: "alpha" }).status, "ambiguous");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("pi, codex and claude transcript helpers cover empty and terminal branches", () => {
  assert.equal(piLastTurn([]), null);
  assert.deepEqual(piLastTurn([{ type: "message", message: { role: "user", content: "hi" } }]), { prompt: "hi", answer: null });
  assert.deepEqual(
    piLastTurn([
      { type: "message", message: { role: "user", content: "hi" } },
      { type: "message", message: { role: "assistant", content: "yo" } },
    ]),
    { prompt: "hi", answer: "yo" },
  );
  assert.equal(stateFromRows([{ type: "message", message: { role: "toolResult" } }]), "unknown");
  assert.equal(stateFromRows([{ type: "message", message: { role: "assistant", content: [{ type: "toolCall" }] } }]), "working");
  assert.equal(
    stateFromRows([
      { type: "message", message: { role: "assistant", content: [{ type: "toolCall", id: "c" }] } },
      { type: "message", message: { role: "toolResult", toolCallId: "c" } },
    ]),
    "unknown",
  );
  assert.equal(typeof piLastTurn, "function");
  assert.equal(codexLastTurn([]), null);
  assert.equal(claudeLastTurn([]), null);
  assert.equal(
    nameOf([
      { type: "agent-name", agentName: " " },
      { type: "custom-title", customTitle: "Name" },
    ]),
    "Name",
  );
  assert.deepEqual(
    [
      ...openCalls([
        {
          message: {
            content: [
              { type: "tool_use", id: "c" },
              { type: "tool_result", tool_use_id: "c" },
            ],
          },
        },
      ]),
    ],
    [],
  );
  assert.equal(readClaudeSession("/missing", "/p"), null);
  assert.equal(readCodexSession("/missing"), null);
});

test("codex queue argv and outcome cover refusal, toggles and warnings", () => {
  const id = "00000000-0000-0000-0000-000000000001";
  assert.equal(codexQueueArgv().ok, false);
  assert.equal(codexQueueArgv({ thread: id, message: "hi", resume: true, enable: ["x"] }).ok, false);
  assert.deepEqual(codexQueueArgv({ thread: id, message: "hi", enable: ["a"], disable: ["b"] }).args, [
    "queue",
    "--thread",
    id,
    "--message",
    "hi",
    "--enable",
    "a",
    "--disable",
    "b",
  ]);
  assert.equal(queueOutcome({ status: 1 }).reason, "the queue command failed without saying why");
  assert.equal(queueOutcome({ status: 1, stderr: "unknown thread" }).queued, false);
  assert.equal(queueOutcome({ status: 0, stderr: "resume warn failed", resumeAsked: true }).warning, "resume warn failed");
  assert.equal(queueOutcome({ status: 0, resumeAsked: true }).activated, "unconfirmed");
  assert.equal(queueOutcome({ status: 0 }).activated, "not-asked");
});

test("peer screen covers ambiguous, model delivery and missing wake", async () => {
  const adapter = {
    host: "opencode",
    discover: async () => ({ status: "ambiguous", candidates: [{ sessionId: "a" }, { sessionId: "b" }] }),
    observe: async () => ({ state: "idle", proof: "hook", lastTurn: null }),
    deliver: () => ({}),
    capabilities: () => ({ deliver: { executor: "model" } }),
    wake: () => ({}),
  };
  const screen = await peerScreen("worker", { host: "opencode", registry: { get: () => adapter } });
  assert.match(screen, /two sessions answer/u);
  const found = { ...adapter, discover: async () => ({ status: "found", session: { sessionId: "s", name: "w", file: "/tmp/f", lastTurn: { prompt: "p", answer: "a" } } }) };
  const text = await peerScreen("w", { host: "opencode", registry: { get: () => found } });
  assert.match(text, /unsupported on this host/u);
  const model = { ...found, capabilities: () => ({ deliver: { executor: "model" } }), deliver: () => ({ instruction: "send it" }) };
  assert.match(await peerScreen("w", { host: "opencode", registry: { get: () => model } }), /send it/u);
  const none = await peerScreen("x", { host: null, registry: { get: () => null } });
  assert.match(none, /host: `unknown`/u);
});

test("null stdout, default presence live check and codex metadatas fallback", () => {
  assert.equal(sendOutcome({ status: 0, stdout: null }).accepted, false);
  assert.equal(sendOutcome({ status: 0, stdout: "12" }).accepted, false);
  assert.equal(runPiIntercomSend({ to: "peer", text: "hi", spawn: () => ({ status: 0 }) }).accepted, false);
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-presence2-"));
  mkdirSync(join(root, "peers"), { recursive: true });
  writeFileSync(join(root, "peers", "a.json"), JSON.stringify({ id: "x", pid: "bad", updatedAt: 1 }));
  writeFileSync(join(root, "peers", "b.json"), JSON.stringify({ id: "y", name: null, pid: process.pid, updatedAt: 199_999 }));
  try {
    const records = readPresence({ root, now: 200_000 });
    assert.equal(records.length, 1);
    assert.equal(records[0].stale, false);
    assert.equal(presenceOf(records, { name: "y" }).status, "found");
    assert.equal(presenceOf(records, { name: "zzz" }).status, "none");
    const file = join(root, "codex.jsonl");
    writeFileSync(
      file,
      [
        JSON.stringify({ type: "session_meta", payload: { id: "s1" } }),
        JSON.stringify({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "hi" }] } }),
        JSON.stringify({ type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "yo" }] } }),
      ].join("\n") + "\n",
    );
    const session = readCodexSession(file);
    assert.equal(session.projectDir, "");
    assert.equal(session.cliVersion, "");
    assert.deepEqual(session.lastTurn, { prompt: "hi", answer: "yo" });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
