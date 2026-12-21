/** @module test/session/live-peer-process - abrupt process death invalidates connection presence. */
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-live-peers-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };

process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;
const { listLivePeers } = await import("../_live-peers.js");
const { setSessionPersona } = await import("../../directive/_session-persona.js");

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

test("an abruptly killed registration process cannot leave a live peer", async (t) => {
  const project = join(home, "killed");
  const moduleUrl = new URL("../_live-peers.js", import.meta.url).href;
  const code = `import {createPeerConnection} from ${JSON.stringify(moduleUrl)};
    const connection = createPeerConnection();
    process.send(connection.register({projectDir: process.env.RULE_PEER_TEST_PROJECT, sessionId: "killed", host: "codex"}));
    process.on("message", () => {});`;

  setSessionPersona("engineer", project, "killed");

  const child = spawn(process.execPath, ["--input-type=module", "-e", code], {
    env: { ...process.env, RULE_PEER_TEST_PROJECT: project },
    stdio: ["ignore", "ignore", "inherit", "ipc"],
  });

  t.after(() => child.kill());

  const [registered] = await once(child, "message");

  assert.equal(registered, true);
  assert.equal(listLivePeers(project).length, 1);

  const exited = once(child, "exit");

  child.kill("SIGKILL");
  await exited;
  assert.deepEqual(listLivePeers(project), []);
});
