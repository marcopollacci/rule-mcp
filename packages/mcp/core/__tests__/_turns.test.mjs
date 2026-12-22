/**
 * @module test/session-turns
 *
 * WS4 of the intercom adapters plan: a sequence of hook payloads produces the
 * record the sidecar reads, in a temporary home.
 *
 * The rule under test is the one the first real run paid for: a working record
 * that stopped receiving events reads `unknown` with its age, never `idle`.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-turns-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { STALE_AFTER_MS, readTurn, recordTurn, turnFile, turnState } = await import("../session/_turns.js");
const { readSessionPersona, setSessionPersona } = await import("../directive/_session-persona.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const project = join(home, "project");
const at = (n) => ({ now: 1_000_000 + n });
const start = { session_id: "sess-1", cwd: project, source: "startup" };
const prompt = { session_id: "sess-1", cwd: project, prompt_id: "prompt-7" };
const stop = { session_id: "sess-1", cwd: project, last_assistant_message: "green.\nsecond line" };

test("a sequence of payloads builds one record, under the project key and session id", () => {
  recordTurn("session-start", start, at(0));
  const working = recordTurn("prompt-submit", prompt, at(10));

  assert.equal(working.state, "working");
  assert.equal(working.promptId, "prompt-7", "the prompt id is kept, so a verdict can name its batch");
  assert.ok(turnFile(project, "sess-1").endsWith("sess-1.json"), "the file is named by session");

  const idle = recordTurn("stop", stop, at(20));

  assert.equal(idle.state, "idle");
  assert.equal(idle.lastAssistant, "green.", "only the first line is kept");
  assert.ok("commit" in idle, "the commit is part of the record, null outside a work tree");
  assert.equal(readTurn(project, "sess-1").state, "idle");
  assert.deepEqual(readdirSync(join(home, "state", "turns")).length, 1, "one project directory, no temporary file");
});

test("a stop inside a work tree records the commit the tree is on", () => {
  const record = recordTurn("stop", { session_id: "sess-commit", cwd: process.cwd() }, at(30));

  assert.match(String(record.commit), /^[0-9a-f]{4,40}$/u, "the short HEAD revision lands in the ledger");
});

test("a working record with no event for too long reads unknown, with its age", () => {
  recordTurn("prompt-submit", prompt, at(0));
  const record = readTurn(project, "sess-1");

  assert.equal(turnState(record, 1_000_000 + STALE_AFTER_MS).state, "working", "inside the window it is still a proof");

  const stale = turnState(record, 1_000_000 + STALE_AFTER_MS + 1);

  assert.equal(stale.state, "unknown", "past it, nothing proves the turn is still running");
  assert.ok(stale.age > STALE_AFTER_MS, "and the age is reported, so a screen can print it");
});

test("a stale Stop record reads unknown, and a fresh one still proves idle", () => {
  recordTurn("stop", stop, at(0));
  const record = readTurn(project, "sess-1");

  assert.equal(turnState(record, 1_000_000 + STALE_AFTER_MS).state, "idle", "a fresh Stop record proves idle");
  assert.equal(turnState(record, 1_000_000 + STALE_AFTER_MS + 1).state, "unknown", "a stale Stop record proves nothing; a message can start a turn without a hook event");
});

test("session end closes the record and drops that session's persona", () => {
  setSessionPersona("security", project, "sess-2");
  recordTurn("session-start", { session_id: "sess-2", cwd: project }, at(0));
  const ended = recordTurn("session-end", { session_id: "sess-2", cwd: project }, at(5));

  assert.equal(ended.state, "ended");
  assert.equal(readSessionPersona(project, "sess-2"), "", "the persona of a finished session does not outlive it");
});

test("a permission request records a waiting turn that reads waiting", () => {
  recordTurn("prompt-submit", { session_id: "sess-wait", cwd: project }, at(0));
  const waiting = recordTurn("permission-request", { session_id: "sess-wait", cwd: project }, at(10));

  assert.equal(waiting.state, "waiting", "an open permission prompt is a state of its own");
  assert.equal(waiting.source, "permission-request");
  assert.equal(turnState(readTurn(project, "sess-wait"), 1_000_000 + 10).state, "waiting");
});

test("a payload with no session id writes nothing", () => {
  assert.equal(recordTurn("stop", { cwd: project }), null, "a host that names no session gets no record");
  assert.equal(recordTurn("stop", { session_id: "sess-3" }), null, "and neither does a payload with no project");
});

test("a record written under the old project key is still read", async () => {
  const { projectKey } = await import("rule-mcp-shared");
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const legacyFile = join(home, "state", "turns", projectKey(project), "legacy.json");

  mkdirSync(join(legacyFile, ".."), { recursive: true });
  writeFileSync(legacyFile, JSON.stringify({ sessionId: "legacy", state: "idle", updatedAt: 1 }), "utf8");

  assert.equal(readTurn(project, "legacy").state, "idle", "an old key is a fallback, not a lost record");
});

test("an unreadable record is no record", () => {
  const file = turnFile(project, "sess-broken");

  recordTurn("session-start", { session_id: "sess-broken", cwd: project }, at(0));
  assert.ok(readFileSync(file, "utf8").includes("idle"), "the record is on disk");
  assert.equal(turnState(null).state, "unknown", "a missing record proves nothing");
});
