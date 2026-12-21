/** @module test/session/live-peers - registration needs a persona, folder, and live connection process. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-live-peers-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };

process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { createPeerConnection, listLivePeers } = await import("../_live-peers.js");
const { setSessionPersona } = await import("../../directive/_session-persona.js");
const { recordTurn } = await import("../_turns.js");

after(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  rmSync(home, { recursive: true, force: true });
});

/** A connection backed by a process whose birth identity can change. */
function connection() {
  let identity = "born-once";
  const processIdentity = () => identity;

  return { peer: createPeerConnection({ pid: 123, processIdentity }), processIdentity, identity: (value) => (identity = value) };
}

test("only impersonated sessions in the exact folder appear, without a team", () => {
  const project = join(home, "scope");
  const live = connection();

  for (const [sessionId, projectDir, role, mode] of [
    ["engineer", project, "engineer", "persona"],
    ["reviewer", project, "reviewer", "sidecar"],
    ["nested", join(project, "nested"), "qa", "persona"],
    ["other", join(home, "other"), "docs", "persona"],
  ]) {
    setSessionPersona(role, projectDir, sessionId, { mode });
    live.peer.register({ projectDir, sessionId, host: "codex" });
  }

  live.peer.register({ projectDir: project, sessionId: "no-persona", host: "codex" });
  const peers = listLivePeers(project, { processIdentity: live.processIdentity });

  assert.deepEqual(
    peers.map(({ sessionId, role, mode }) => ({ sessionId, role, mode })),
    [
      { sessionId: "engineer", role: "engineer", mode: "persona" },
      { sessionId: "reviewer", role: "reviewer", mode: "sidecar" },
    ],
  );
  assert.equal(peers[0].pid, 123);
  assert.equal(peers[0].proof, "mcp-connection");
  assert.equal(peers[0].state, "unknown", "presence alone does not prove a turn state");
  live.peer.close();
});

test("dead processes and reused PIDs cannot keep peers live", () => {
  const project = join(home, "process");
  const live = connection();

  setSessionPersona("engineer", project, "process");
  live.peer.register({ projectDir: project, sessionId: "process", host: "codex" });
  assert.equal(listLivePeers(project, { processIdentity: live.processIdentity }).length, 1);
  live.identity(null);
  assert.deepEqual(listLivePeers(project, { processIdentity: live.processIdentity }), []);
  live.identity("reused-pid");
  assert.deepEqual(listLivePeers(project, { processIdentity: live.processIdentity }), []);
  live.peer.close();
});

test("closing one connection cannot remove another connection's registration", () => {
  const project = join(home, "connections");
  const first = connection();
  const second = connection();

  setSessionPersona("engineer", project, "shared-id");
  const registration = { projectDir: project, sessionId: "shared-id", host: "codex" };

  first.peer.register(registration);
  second.peer.register(registration);
  assert.equal(listLivePeers(project, { processIdentity: first.processIdentity }).length, 1);
  first.peer.close();
  assert.equal(listLivePeers(project, { processIdentity: second.processIdentity }).length, 1);
  second.peer.close();
  second.peer.register(registration);
  assert.deepEqual(listLivePeers(project, { processIdentity: second.processIdentity }), []);
});

test("clearing a persona or ending a session removes it from live discovery", () => {
  const project = join(home, "clear");
  const live = connection();

  setSessionPersona("engineer", project, "clear");
  live.peer.register({ projectDir: project, sessionId: "clear", host: "codex" });
  setSessionPersona("none", project, "clear");
  assert.deepEqual(listLivePeers(project, { processIdentity: live.processIdentity }), []);
  setSessionPersona("qa", project, "clear");
  recordTurn("session-end", { cwd: project, sessionId: "clear" });
  assert.deepEqual(listLivePeers(project, { processIdentity: live.processIdentity }), []);
  live.peer.close();
});

test("missing process proof never registers a peer", () => {
  const project = join(home, "missing");
  const peer = createPeerConnection({ processIdentity: () => null });

  setSessionPersona("engineer", project, "missing");
  assert.equal(peer.register({ projectDir: project, sessionId: "missing", host: "codex" }), false);
  assert.deepEqual(listLivePeers(project), []);
  peer.close();
});

test("folder aliases agree while linked worktrees remain separate", () => {
  const project = join(home, "canonical");
  const alias = join(home, "alias");

  mkdirSync(project);
  symlinkSync(project, alias, process.platform === "win32" ? "junction" : "dir");
  const live = connection();

  setSessionPersona("engineer", project, "alias");
  live.peer.register({ projectDir: alias, sessionId: "alias", host: "codex" });
  assert.equal(listLivePeers(project, { processIdentity: live.processIdentity }).length, 1);
  assert.equal(listLivePeers(alias, { processIdentity: live.processIdentity }).length, 1);
  const worktree = join(home, "worktree");

  mkdirSync(worktree);
  writeFileSync(join(worktree, ".git"), `gitdir: ${join(project, ".git", "worktrees", "worktree")}\n`);
  assert.deepEqual(listLivePeers(worktree, { processIdentity: live.processIdentity }), []);
  live.peer.close();
});
