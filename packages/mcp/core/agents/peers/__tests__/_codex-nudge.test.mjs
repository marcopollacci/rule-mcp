/**
 * WS10-T6, Codex portability gate: the optional nudge and activation stay apart
 * from base pull delivery, and no other host gains a wake capability.
 */
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-codex-nudge-"));
const previousHome = process.env.HOME;
const previousState = process.env.RULE_MCP_HOME;
const previousProfile = process.env.USERPROFILE;

process.env.HOME = home;
process.env.USERPROFILE = home;
process.env.RULE_MCP_HOME = home;

const { createCodexAdapter } = await import("../_codex.js");
const { codexQueueArgv, queueOutcome } = await import("../_codex-queue.js");
const { runCodexQueue } = await import("../_codex-run.js");
const { createPiAdapter } = await import("../_pi.js");
const { createClaudeAdapter } = await import("../_claude.js");
const { createCopilotAdapter } = await import("../_copilot.js");
const { createOpencodeAdapter } = await import("../_opencode.js");
const { bindMember, createTeam, item, readTeam, writeTeam } = await import("../../../team/index.js");

after(() => {
  process.env.HOME = previousHome;
  process.env.RULE_MCP_HOME = previousState;
  if (previousProfile === undefined) {
    delete process.env.USERPROFILE;
  } else {
    process.env.USERPROFILE = previousProfile;
  }
  rmSync(home, { recursive: true, force: true });
});

const THREAD = "01a19a5f-609f-7c31-bb21-cd4c38769391";
const fake = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "fake-codex.mjs");
const spawn = (mode) => (command, args, options) => spawnSync(process.execPath, [fake, ...args], { ...options, env: { ...process.env, FAKE_CODEX_MODE: mode } });

test("the base nudge queues without asking for activation and carries no --resume flag", async () => {
  const calls = [];
  const adapter = createCodexAdapter({
    home,
    queue: (options) => {
      calls.push(options);
      return queueOutcome({ status: 0 });
    },
  });

  const run = await adapter.deliver({ sessionId: THREAD }, { text: "read ledger item itm_0001" }).run();

  assert.equal(run.queued, true, "the nudge is queued");
  assert.equal(run.activated, "not-asked", "queueing is not starting a turn");
  assert.equal(calls[0].resume, false);
  assert.equal(calls[0].thread, THREAD, "the thread is the native session id");
  assert.equal(codexQueueArgv({ thread: THREAD, message: "x" }).args.includes("--resume"), false, "the base argv carries no --resume");
});

test("activation is its own call, and a zero exit still reports unconfirmed", () => {
  const built = codexQueueArgv({ thread: THREAD, message: "read ledger item itm_0001", resume: true });
  const run = runCodexQueue({ thread: THREAD, message: "nudge", resume: true, spawn: spawn("ok") });

  assert.equal(built.ok, true);
  assert.equal(built.args.includes("--resume"), true, "only the separate call names --resume");
  assert.equal(run.ok, true, "the command succeeded");
  assert.equal(run.queued, true);
  assert.equal(run.activated, "unconfirmed", "exit zero proves the queue, never the resumed turn");
});

test("an idle Codex worker that never pulled keeps its item pending after a queued nudge", async () => {
  const repository = join(home, "repo");

  createTeam({
    repository,
    id: "t-nudge",
    lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
    members: [{ name: "codex-worker", role: "backend", host: "codex", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "t-nudge", name: "codex-worker", host: "codex", runtime: "local", sessionId: THREAD });

  const record = readTeam(repository, "t-nudge");
  writeTeam(repository, { ...record, members: record.members.map((member) => ({ ...member, items: [item({ id: "itm_0001", kind: "assignment", text: "read WS10-T6" })] })) });

  const adapter = createCodexAdapter({ home, queue: () => queueOutcome({ status: 0 }) });
  const run = await adapter.deliver({ sessionId: THREAD }, { text: "intercom item itm_0001 is ready; read the ledger" }).run();

  assert.equal(run.queued, true);
  const member = readTeam(repository, "t-nudge").members[0];

  assert.equal(member.items[0].state, "pending", "a queued nudge is not a pull and not an acknowledgment");
});

test("no other host gains a wake capability", () => {
  const hosts = [
    ["pi", createPiAdapter({ home })],
    ["claude", createClaudeAdapter({ home })],
    ["copilot", createCopilotAdapter()],
    ["opencode", createOpencodeAdapter({ api: {} })],
  ];

  for (const [name, adapter] of hosts) {
    const wake = adapter.capabilities().wake;

    assert.notEqual(wake.executor, "server", `${name} gains no server wake`);
    assert.notEqual(wake.executor, "hook", `${name} gains no hook wake`);
    assert.equal(["model", "unsupported"].includes(wake.executor), true, `${name} wake stays a model instruction or unsupported`);
  }

  assert.equal(createPiAdapter({ home }).capabilities().wake.executor, "model", "pi has no idle notice, only a model instruction");
  assert.equal(createCopilotAdapter().capabilities().wake.executor, "unsupported");
  assert.equal(createOpencodeAdapter({ api: {} }).capabilities().wake.executor, "unsupported");
});
