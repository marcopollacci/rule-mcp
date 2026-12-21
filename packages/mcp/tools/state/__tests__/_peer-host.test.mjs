/**
 * @module test/state/peer-host
 *
 * WS6-T2, T3 and T5: the state screen asks the peer's own host adapter, prints
 * the state, its proof, the batch and the commit, and hands back the delivery
 * and idle-notice instructions. A host with no adapter gets its citation row,
 * marked as not exercised, and the outbox.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-peer-host-"));
const stateHome = mkdtempSync(join(tmpdir(), "rule-mcp-peer-host-state-"));
const previousState = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = stateHome;

const { peerScreen } = await import("../../../core/agents/_peer-message.js");
const { slugsFor } = await import("../../../core/agents/transcripts/_fs.js");
const { hostFromClient } = await import("../../../core/agents/peers/index.js");
const { recordTurn } = await import("../../../core/session/_turns.js");
const { projectState } = await import("../_state.js");

after(() => {
  if (previousState === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousState;
  }

  rmSync(home, { recursive: true, force: true });
  rmSync(stateHome, { recursive: true, force: true });
});

/** A Claude transcript under the project slug the host uses. */
function claudeSession(projectDir, sessionId, name) {
  const dir = join(home, ".claude", "projects", slugsFor(projectDir).claude);

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `${sessionId}.jsonl`),
    [
      JSON.stringify({ type: "agent-name", agentName: name, sessionId }),
      JSON.stringify({ type: "user", message: { role: "user", content: [{ type: "text", text: "verify the batch" }] } }),
    ].join("\n") + "\n",
    "utf8",
  );
}

test("a client name names a host, and an unknown one names nothing", () => {
  assert.equal(hostFromClient("claude-code/2.1.275"), "claude");
  assert.equal(hostFromClient("pi/1.8.0"), "pi");
  assert.equal(hostFromClient("GitHub Copilot CLI/1.0.103"), "copilot");
  assert.equal(hostFromClient(), undefined);
});

test("the screen prints the proof, the batch, the commit and the host instructions", async () => {
  claudeSession("/projects/screen", "sess-screen", "video engine");
  recordTurn("prompt-submit", { session_id: "sess-screen", cwd: "/projects/screen", prompt_id: "prompt-11" });

  const screen = await peerScreen("video engine", { home, host: "claude", projectDir: "/projects/screen" });

  assert.match(screen, /host: `claude`/u);
  assert.match(screen, /state: `working` \(proof: `hook`\)/u, "the ledger proves the state, and says so");
  assert.match(screen, /batch: `prompt-11`/u, "the batch a verdict can name");
  assert.match(screen, /deliver: Send `SendMessage`/u, "the host's own delivery instruction");
  assert.match(screen, /wake: Send `SendMessage` with `notify_when_idle`/u);
});

test("an async adapter is awaited before the screen reads its answer", async () => {
  const registry = {
    get: (host) =>
      host === "opencode"
        ? {
            host: "opencode",
            discover: async () => ({ status: "found", session: { sessionId: "ses_async", name: "opencode worker" } }),
            observe: async () => ({ state: "idle", proof: "hook", lastTurn: null }),
            capabilities: () => ({ deliver: { executor: "server" } }),
            wake: () => ({ instruction: "Wait for the peer's own run" }),
          }
        : null,
  };
  const screen = await peerScreen("opencode worker", { host: "opencode", registry });

  assert.match(screen, /state: `idle` \(proof: `hook`\)/u, "the awaited proof reaches the screen");
  assert.match(screen, /deliver: the server sends it/u);
});

test("a host with a citation row and no adapter says so and points at the outbox", async () => {
  const screen = await peerScreen("worker", { host: "devin" });

  assert.match(screen, /state: `unsupported`/u);
  assert.match(screen, /not exercised/u, "the row is a citation, not a channel that ran");
  assert.match(screen, /docs\/sidecar\/outbox\.md/u, "the fallback is named");
});

test("the state tool reaches the same screen with the host it was given", async () => {
  claudeSession("/projects/tool", "sess-tool", "api worker");

  const screen = await projectState("/projects/tool", { peer: "api worker", home, host: "claude" });

  assert.match(screen, /# Peer: api worker/u);
  assert.match(screen, /host: `claude`/u);
});

test("a Codex peer with no name prints its session id, never undefined", async () => {
  const id = "01a299d6-52bc-7143-abc7-767bc7ac4902";
  const project = "/projects/codex-screen";
  const dir = join(home, ".codex", "sessions", "2026", "12", "21");

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `rollout-2026-12-21T10-00-00-${id}.jsonl`),
    [
      JSON.stringify({ type: "session_meta", payload: { id, cwd: project, originator: "codex_exec", cli_version: "0.177.0" } }),
      JSON.stringify({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "check the batch" }] } }),
    ].join("\n") + "\n",
    "utf8",
  );

  const screen = await peerScreen(id, { home, host: "codex", projectDir: project });

  assert.match(screen, new RegExp(`# Peer: ${id}`, "u"), "a session with no name is named by its id");
  assert.doesNotMatch(screen, /undefined/u, "the header never renders an empty name");
});

test("a host the server delivers through says so, and reading the screen sends nothing", async () => {
  const project = "/projects/server-deliver";
  const dir = join(home, ".pi", "agent", "sessions", "--projects-server-deliver--");

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "sess-send.jsonl"),
    [
      JSON.stringify({ type: "session", version: 3, id: "sess-send", timestamp: "2026-12-09T10:00:00.000Z", cwd: project }),
      JSON.stringify({ type: "session_info", name: "verdict peer", timestamp: "2026-12-09T10:00:00.000Z" }),
    ].join("\n") + "\n",
    "utf8",
  );

  const screen = await peerScreen("verdict peer", { home, host: "pi", projectDir: project });

  assert.match(screen, /deliver: the server sends it through `pi`/u, "a server executor is stated, never turned into an instruction");
  assert.match(screen, /reading this screen delivers nothing/u, "and the reader is told the screen is a report");
  assert.match(screen, /wake: Run `intercom_peers`/u, "the idle notice stays an instruction the model acts on");
});
