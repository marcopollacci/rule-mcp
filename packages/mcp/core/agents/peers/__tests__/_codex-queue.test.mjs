/**
 * @module test/core/agents/peers/codex-queue
 *
 * WS9-T2, T6 and T7: the queue argv, and the three outcomes the native command
 * can produce. The pinned help is `codex-cli 0.174.0`, whose `queue` accepts a
 * UUID or an exact name and whose `--resume` "produces a warning and the command
 * still succeeds" when the resume fails.
 */

import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import { codexQueueArgv, queueOutcome } from "../_codex-queue.js";
import { runCodexQueue } from "../_codex-run.js";

const THREAD = "01a19a5f-609f-7c31-bb21-cd4c38769391";
const fake = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-codex.mjs");

/** The fake binary, spawned the way the real one is. */
const spawn = (mode) => (command, args, options) => spawnSync(process.execPath, [fake, ...args], { ...options, env: { ...process.env, FAKE_CODEX_MODE: mode } });

test("the argv is an array, addresses a UUID, and carries the nudge", () => {
  const built = codexQueueArgv({ thread: THREAD, message: "read ledger item itm_0001" });

  assert.equal(built.ok, true);
  assert.equal(built.command, "codex");
  assert.deepEqual(built.args, ["queue", "--thread", THREAD, "--message", "read ledger item itm_0001"]);
});

test("a title is not an address, and activation is not a feature toggle", () => {
  const titled = codexQueueArgv({ thread: "Refactor auth module", message: "x" });
  const empty = codexQueueArgv({ thread: THREAD, message: "  " });
  const mixed = codexQueueArgv({ thread: THREAD, message: "x", resume: true, enable: ["beta"] });

  assert.equal(titled.ok, false, "a generated title is refused");
  assert.match(titled.reasons.join(" "), /UUID/u);
  assert.equal(empty.ok, false);
  assert.equal(mixed.ok, false);
});

test("a successful queue is queued, and asks for no activation by default", () => {
  const run = runCodexQueue({ thread: THREAD, message: "read the ledger", spawn: spawn("ok") });

  assert.equal(run.ok, true);
  assert.equal(run.queued, true);
  assert.equal(run.activated, "not-asked", "queueing a message is not starting a turn");
});

test("an unknown thread is a refusal, not a queued nudge", () => {
  const run = runCodexQueue({ thread: THREAD, message: "read the ledger", spawn: spawn("invalid") });

  assert.equal(run.ok, false);
  assert.equal(run.queued, false);
  assert.match(run.reason, /unknown thread/u);
});

test("a resume that fails exits zero and still proves no activation", () => {
  const run = runCodexQueue({ thread: THREAD, message: "read the ledger", resume: true, spawn: spawn("warn") });

  assert.equal(run.ok, true, "the queue itself succeeded");
  assert.equal(run.queued, true);
  assert.equal(run.activated, "unconfirmed", "exit zero is not proof that the worker resumed");
  assert.match(run.warning, /resume failed/u, "the warning is carried, not swallowed");
});

test("a queue whose resume produced no warning is still unconfirmed", () => {
  const outcome = queueOutcome({ status: 0, stdout: "queued\n", resumeAsked: true });

  assert.equal(outcome.queued, true);
  assert.equal(outcome.activated, "unconfirmed", "nothing in the output proves a resumed turn");
  assert.equal(outcome.warning, null);
});
