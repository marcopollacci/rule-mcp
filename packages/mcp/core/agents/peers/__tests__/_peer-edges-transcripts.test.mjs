/** Coverage edges for peer transcripts, queue and screen helpers. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { codexQueueArgv, queueOutcome } from "../_codex-queue.js";
import { lastTurnOf as codexLastTurn, readCodexSession } from "../_codex-session.js";
import { lastTurnOf as claudeLastTurn, nameOf, openCalls, readClaudeSession } from "../_claude-session.js";
import { runPiIntercomSend, sendOutcome } from "../_pi-intercom-run.js";
import { presenceOf, readPresence } from "../_pi-presence.js";
import { lastTurnOf as piLastTurn, stateFromRows } from "../_pi-state.js";
import { peerScreen } from "../../_peer-message.js";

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
