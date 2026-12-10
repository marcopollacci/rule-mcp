/**
 * @module test/guard/turns-hooks
 *
 * WS4-T7: the two ledger hooks. `stop` and `session-end` write the turn record
 * and answer pass-through JSON, because a hook that decides nothing must not be
 * able to block a turn.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-guard-turns-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { runGuard } = await import("../index.js");
const { readTurn } = await import("../../../core/session/_turns.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

/** Run one guard subcommand over a payload and collect its output. */
async function run(kind, payload) {
  let out = "";

  await runGuard(kind, { payload, write: (text) => (out += text) });

  return out;
}

const project = join(home, "project");

test("stop writes an idle turn and answers pass-through JSON", async () => {
  const out = await run("stop", { session_id: "sess-stop", cwd: project, last_assistant_message: "done." });

  assert.equal(out, "{}", "a ledger hook decides nothing, so it answers an empty object");
  assert.equal(readTurn(project, "sess-stop").state, "idle");
});

test("session-end closes the record and answers pass-through JSON", async () => {
  const out = await run("session-end", { session_id: "sess-stop", cwd: project });

  assert.equal(out, "{}");
  assert.equal(readTurn(project, "sess-stop").state, "ended");
});

test("a payload with no session writes nothing and still answers", async () => {
  const out = await run("stop", { cwd: project });

  assert.equal(out, "{}", "the hook always answers, so the host never waits");
});
