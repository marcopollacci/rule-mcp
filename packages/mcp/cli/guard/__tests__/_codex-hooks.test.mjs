/**
 * @module test/guard/codex-hooks
 *
 * WS9-T4 and T5: the payloads Codex sends, as the contracts that read them.
 *
 * Codex hands a hook `session_id`, `cwd` and turn-scoped ids, and its `Stop`
 * carries `stop_hook_active`. The guard writes the turn ledger under that session
 * id and never continues a turn, so a continuation guard cannot fire twice. A
 * session that installed no hook has no ledger, which is why `unknown` is the
 * fallback rather than `idle`.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-codex-hooks-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { runGuard } = await import("../index.js");
const { readTurn } = await import("../../../core/session/_turns.js");
const { promptDirective, sessionDirective } = await import("../../../core/directive/index.js");
const { readSessionPersona, setSessionPersona } = await import("../../../core/directive/_session-persona.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const project = join(home, "project");

/** Run one guard subcommand over a Codex-shaped payload. */
async function run(kind, payload) {
  let out = "";

  await runGuard(kind, { payload, write: (text) => (out += text) });

  return out;
}

test("session start injects the directive, keyed by the session Codex names", async () => {
  const out = await run("session-start", { session_id: "codex-sess-1", cwd: project, source: "startup" });

  assert.match(out, /PIX SESSION DIRECTIVE/u, "the context arrives as the SessionStart contract requires");
  assert.equal(readTurn(project, "codex-sess-1").state, "idle", "a session that has not started a turn is idle, by its own event");
});

test("a prompt starts a turn, and a stop closes it in the same record", async () => {
  await run("prompt-submit", { session_id: "codex-sess-1", cwd: project, prompt: "run the gate" });

  assert.equal(readTurn(project, "codex-sess-1").state, "working");

  const out = await run("stop", { session_id: "codex-sess-1", cwd: project, last_assistant_message: "green." });

  assert.equal(out, "{}", "the ledger hook decides nothing, so it cannot block a turn");
  assert.equal(readTurn(project, "codex-sess-1").state, "idle");
  assert.equal(readTurn(project, "codex-sess-1").lastAssistant, "green.");
});

test("a stop that already continued still answers pass-through and rewrites the record", async () => {
  await run("prompt-submit", { session_id: "codex-sess-2", cwd: project });

  const out = await run("stop", { session_id: "codex-sess-2", cwd: project, stop_hook_active: true });

  assert.equal(out, "{}", "the guard never continues a turn, so a loop guard has nothing to suppress");
  assert.equal(readTurn(project, "codex-sess-2").state, "idle");
});

test("session end closes the record and drops that session's persona", async () => {
  setSessionPersona("qa", project, "codex-sess-3");
  await run("session-start", { session_id: "codex-sess-3", cwd: project });

  assert.equal(readSessionPersona(project, "codex-sess-3"), "qa");

  await run("session-end", { session_id: "codex-sess-3", cwd: project });

  assert.equal(readTurn(project, "codex-sess-3").state, "ended");
  assert.equal(readSessionPersona(project, "codex-sess-3"), "", "a finished session takes no role into the next one");
});

test("two Codex sessions in one project hold two roles, and the project fallback stays empty", () => {
  setSessionPersona("backend", project, "codex-sess-a");
  setSessionPersona("docs", project, "codex-sess-b");

  assert.match(promptDirective(project, "codex-sess-a"), /persona backend/u);
  assert.match(promptDirective(project, "codex-sess-b"), /persona docs/u);
  assert.doesNotMatch(sessionDirective(project), /Persona:/u, "the MCP connection carries no role of its own");
  assert.equal(readSessionPersona(project), "", "and the project-wide fallback is not written by a session");
});

test("a payload with no session id still answers, and writes nothing", async () => {
  const out = await run("stop", { cwd: project });

  assert.equal(out, "{}", "an unparseable or empty payload must not hang the host");
  assert.equal(readTurn(project, "undefined"), null, "and no record appears under a made-up key");
});

test("lifecycle answers carry the fields Codex documents and nothing else", async () => {
  const previous = process.env.RULE_MCP_HOOK_HOST;

  process.env.RULE_MCP_HOOK_HOST = "codex";

  try {
    const prompt = JSON.parse(await run("prompt-submit", { session_id: "codex-shape-1", cwd: project, turn_id: "t-1" }));

    assert.deepEqual(Object.keys(prompt.hookSpecificOutput).sort(), ["additionalContext", "hookEventName"]);
    assert.equal(prompt.hookSpecificOutput.hookEventName, "UserPromptSubmit");
    assert.deepEqual(JSON.parse(await run("session-end", { session_id: "codex-shape-1", cwd: project, turn_id: "t-1" })), {}, "session-end is pass-through");
  } finally {
    process.env.RULE_MCP_HOOK_HOST = previous;
  }
});
