/** @module test/server/live-peers - native sessions share a process without sharing identities. */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-peer-tool-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };

process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { clearTools, callTool, listTools } = await import("../../tools/router/index.js");
const { registerImpersonationTool } = await import("../../tools/actions/_impersonation.js");
const { registerStateTool } = await import("../../tools/state/index.js");
const { registerToolHandlers } = await import("../_tool-handlers.js");
const { listLivePeers } = await import("../../core/session/_live-peers.js");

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

test("MCP impersonation registers each native session and disconnect removes only its peers", async () => {
  clearTools();
  registerImpersonationTool();
  registerStateTool();
  const handlers = [];
  let closed = 0;
  const server = {
    setRequestHandler: (_schema, handler) => handlers.push(handler),
    getClientVersion: () => ({ name: "opencode", version: "test" }),
    onclose: () => closed++,
  };
  registerToolHandlers(server);
  const call = (sessionId, role, mode = "persona") =>
    handlers[1]({
      params: {
        name: "rule_tool_impersonation",
        arguments: { role, mode, session: true, sessionId: "wrong", projectDir: home },
        _meta: { "ai.opencode/sessionID": sessionId },
      },
    });
  for (const [sessionId, role, mode] of [
    ["one", "engineer", "persona"],
    ["two", "reviewer", "sidecar"],
  ]) {
    const result = await call(sessionId, role, mode);

    assert.notEqual(result.isError, true, result.content[0].text);
    assert.equal(result._meta.rulePeer.registered, true);
  }

  assert.deepEqual(
    listLivePeers(home).map(({ sessionId, role, mode }) => ({ sessionId, role, mode })),
    [
      { sessionId: "one", role: "engineer", mode: "persona" },
      { sessionId: "two", role: "reviewer", mode: "sidecar" },
    ],
  );
  await call("invalid", "no-such-role");
  assert.equal(listLivePeers(home).length, 2);
  const stateSchema = listTools().find(({ name }) => name === "rule_tool_state").inputSchema;

  assert.equal(stateSchema.properties.peers.type, "boolean");
  const screen = await callTool("rule_tool_state", { projectDir: home, peers: true });

  assert.match(screen.content[0].text, /Live peers/u);
  assert.match(screen.content[0].text, /sidecar/u);
  assert.match(screen.content[0].text, /mcp-connection/u);
  await call("one", "none");
  assert.deepEqual(
    listLivePeers(home).map(({ sessionId }) => sessionId),
    ["two"],
  );
  server.onclose();
  assert.equal(closed, 1, "the previous close handler still runs");
  assert.deepEqual(listLivePeers(home), []);

  const closedScreen = await callTool("rule_tool_state", { projectDir: home, peers: true });

  assert.match(closedScreen.content[0].text, /no live impersonated peers/u, "live discovery never replays a cached peer list");
});

test("one-shot CLI persona calls create no live MCP presence", async () => {
  const result = await callTool("rule_tool_impersonation", { role: "engineer", session: true, sessionId: "cli", projectDir: home });

  assert.notEqual(result.isError, true, result.content[0].text);
  assert.deepEqual(listLivePeers(home), []);
});

test("closing an SDK transport removes peers while the shared server process stays alive", async () => {
  const { Server } = await import("@modelcontextprotocol/sdk/server/index.js");
  const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
  const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
  const server = new Server({ name: "rule-mcp", version: "test" }, { capabilities: { tools: {} } });
  const client = new Client({ name: "codex", version: "test" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  registerToolHandlers(server);
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  try {
    const result = await client.callTool({ name: "rule_tool_impersonation", arguments: { role: "qa", session: true, sessionId: "sdk", projectDir: home } });

    assert.notEqual(result.isError, true, result.content[0].text);
    assert.equal(listLivePeers(home).length, 1);
    await client.close();
    assert.deepEqual(listLivePeers(home), []);
  } finally {
    await client.close();
    await server.close();
  }
});
