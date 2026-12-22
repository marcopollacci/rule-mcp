/**
 * @module test/core/agents/peers/opencode
 *
 * WS11-T2: the adapter against a fake HTTP server. Discovery by directory and by
 * the claim marker, a subagent excluded, an ambiguous title refused, a queued
 * prompt idempotent by id (409 on reuse), queue kept apart from steer, and an
 * interrupt that is its own call.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { createOpencodeAdapter } from "../_opencode.js";
import { createOpencodeApi } from "../_opencode-api.js";
import { fakeRuntime } from "./_opencode.fixture.mjs";

test("discovery finds a session by its claim, inside its directory, and skips the subagent", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const found = await adapter.discover({ name: "video-engine", projectDir: "/projects/a" });

    assert.equal(found.status, "found");
    assert.equal(found.session.sessionId, "ses_parent", "the claimed parent wins; the subagent row is excluded");
    assert.equal(found.session.projectDir, "/projects/a");
  } finally {
    await runtime.close();
  }
});

test("a title two sessions share is refused, not guessed", async () => {
  const runtime = await fakeRuntime();

  try {
    const ambiguous = await createOpencodeAdapter({ baseUrl: runtime.baseUrl }).discover({ name: "Twin", projectDir: "/projects/a" });

    assert.equal(ambiguous.status, "ambiguous");
    assert.equal(ambiguous.candidates.length, 2, "the subagent is not one of the two");
  } finally {
    await runtime.close();
  }
});

test("observation is the runtime's own timestamps, and the proof says so", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const busy = await adapter.observe({ sessionId: "ses_parent" });
    const quiet = await adapter.observe({ sessionId: "ses_twin_a" });
    const missing = await adapter.observe({ sessionId: "ses_absent" });

    assert.equal(busy.state, "working", "busy is later than idle");
    assert.equal(busy.proof, "hook");
    assert.equal(quiet.state, "idle");
    assert.equal(missing.state, "unknown", "a session the API does not answer proves nothing");
  } finally {
    await runtime.close();
  }
});

test("a queued prompt is idempotent by id, and a reuse is a 409 the caller reads", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const first = await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_0001", text: "read item itm_0001" }).run();
    const second = await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_0001", text: "read item itm_0001" }).run();

    assert.equal(first.status, 200);
    assert.equal(second.status, 409, "the same id twice is refused instead of delivered twice");
    assert.deepEqual(
      runtime.state.prompts.get("msg_itm_0001"),
      { id: "msg_itm_0001", text: "read item itm_0001", delivery: "queue", resume: false },
      "queue is the default, and activation is not implied",
    );
  } finally {
    await runtime.close();
  }
});

test("the runtime refuses an id without the msg_ prefix, and deliver sends msg_<item.id>", async () => {
  const runtime = await fakeRuntime();
  const api = createOpencodeApi({ baseUrl: runtime.baseUrl });
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const refused = await api.prompt({ sessionId: "ses_parent", id: "itm_0002", text: "read item itm_0002", delivery: "queue", resume: false });

    assert.equal(refused.status, 400, "the runtime rejects an id that is not msg_ prefixed");

    const sent = await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_0002", text: "read item itm_0002" }).run();

    assert.equal(sent.status, 200, "the adapter sends the id in the shape the runtime accepts");
    assert.equal(runtime.state.prompts.has("msg_itm_0002"), true, "the prefix is msg_ plus the item id");
  } finally {
    await runtime.close();
  }
});

test("interrupt is its own call, and the capability rows keep it apart from activation", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    await adapter.interrupt({ sessionId: "ses_parent" }).run();

    assert.deepEqual(runtime.state.interrupted, ["ses_parent"]);

    const rows = adapter.capabilities();

    assert.equal(rows.deliver.executor, "server");
    assert.equal(rows.activate.executor, "server");
    assert.equal(rows.interrupt.executor, "server");
    assert.equal(rows.wake.executor, "unsupported", "a queued prompt waits; nothing notifies idleness");
  } finally {
    await runtime.close();
  }
});

test("the adapter refuses to guess a server URL, because no default exists", () => {
  assert.throws(() => createOpencodeAdapter({}), /server URL/u);
});

test("a permission request is surfaced, and the adapter never answers it", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const answer = await adapter.permission({ sessionId: "ses_parent" }).run();

    assert.equal(answer.status, 200);
    assert.equal(answer.data.data[0].id, "per_1", "the request reaches a caller who can show it");
    assert.deepEqual(runtime.state.posts, [], "surfacing a request is a read; no reply is posted on the owner's behalf");
  } finally {
    await runtime.close();
  }
});

test("a service password becomes Basic auth on every call", async () => {
  const calls = [];
  const passwordValue = "test-service-credential";
  const api = createOpencodeApi({
    baseUrl: "http://127.0.0.1:1",
    password: passwordValue,
    fetch: async (_url, options) => {
      calls.push(options);

      return { status: 200, ok: true, json: async () => ({}) };
    },
  });

  await api.sessions();

  assert.equal(calls[0].headers.authorization, `Basic ${Buffer.from(`opencode:${passwordValue}`).toString("base64")}`, "the service password authenticates the call");
});

test("a claim keeps the caller-chosen id and the runtime reports the session's own directory", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const claimed = await adapter.claim({ id: "ses_ws11t1", title: "opencode-worker", projectDir: "/projects/claim", role: "backend", peer: "lead" });

    assert.equal(claimed.ok, true);
    assert.equal(claimed.created, true);
    assert.equal(claimed.sessionId, "ses_ws11t1", "the caller chooses the id before the worker starts");
    assert.equal(claimed.claim.projectDir, "/projects/claim");

    const found = await adapter.discover({ name: "opencode-worker", projectDir: "/projects/claim" });

    assert.equal(found.status, "found");
    assert.equal(found.session.projectDir, "/projects/claim", "location.directory is the session's own project");
  } finally {
    await runtime.close();
  }
});

test("a delivered prompt carries the due item text with queue, resume false and the msg_ id, and the capabilities name delivery", async () => {
  const { injectionFor, item } = await import("../../../team/index.js");
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const due = item({ id: "itm_0001", kind: "assignment", text: "read WS11-T2" });
    const sent = await adapter.deliver({ sessionId: "ses_parent" }, { id: due.id, text: injectionFor([due]) }).run();
    const stored = runtime.state.prompts.get("msg_itm_0001");

    assert.equal(sent.status, 200);
    assert.equal(stored.id, "msg_itm_0001");
    assert.equal(stored.delivery, "queue");
    assert.equal(stored.resume, false);
    assert.match(stored.text, /itm_0001 \(assignment\): read WS11-T2/u);

    const rows = adapter.capabilities();

    assert.equal(rows.deliver.executor, "server");
    assert.equal(rows.wake.executor, "unsupported");
  } finally {
    await runtime.close();
  }
});

test("a crashed delivery with the same item id replays without creating a second message", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const first = await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_crash", text: "read the ledger" }).run();
    const second = await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_crash", text: "read the ledger" }).run();
    const stored = runtime.state.posts.filter((post) => post.body?.id === "msg_itm_crash");

    assert.equal(first.status, 200);
    assert.equal([200, 409].includes(second.status), true, "the replay is either answered or refused, never a second message");
    assert.equal(stored.length, 2, "the same msg_ id was sent twice");
    assert.equal(runtime.state.prompts.size, 1, "the runtime keeps one message for that id");
  } finally {
    await runtime.close();
  }
});

test("acknowledged items are not injected again, the stop continuation honours the loop guard, and an idle worker stays pending", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const team = await import("../../../team/index.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-opencode-pull-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    const repository = join(home, "repo");

    team.createTeam({
      repository,
      id: "t-open",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "opencode-worker", role: "backend", host: "opencode", runtime: "local", isolation: "worktree" }],
    });
    team.bindMember({ repository, teamId: "t-open", name: "opencode-worker", host: "opencode", runtime: "local", sessionId: "ses_parent" });

    const record = team.readTeam(repository, "t-open");
    team.writeTeam(repository, {
      ...record,
      members: record.members.map((member) => ({ ...member, items: [team.item({ id: "itm_op", kind: "assignment", text: "read WS11-T2" })] })),
    });

    const queued = await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_op", text: "intercom item itm_op is ready; read the ledger" }).run();

    assert.equal(queued.status, 200);
    assert.equal(team.readTeam(repository, "t-open").members[0].items[0].state, "pending", "a queued nudge is not a pull");

    const injected = team.pullContext({ repository, sessionId: "ses_parent" });

    assert.match(injected, /itm_op \(assignment\): read WS11-T2/u);
    assert.equal(team.pullContext({ repository, sessionId: "ses_parent" }), "", "an injected item is not injected again");

    assert.equal(team.acknowledgeItems({ repository, teamId: "t-open", caller: "ses_parent", ids: ["itm_op"] }).ok, true);
    assert.equal(team.pullContext({ repository, sessionId: "ses_parent" }), "", "an acknowledged item is not injected again");

    team.writeTeam(repository, {
      ...team.readTeam(repository, "t-open"),
      members: team.readTeam(repository, "t-open").members.map((member) => ({ ...member, items: [team.item({ id: "itm_loop", kind: "note", text: "still owed" })] })),
    });

    assert.equal(team.pullContinuation({ repository, sessionId: "ses_parent" }).decision, "block");
    assert.equal(team.pullContinuation({ repository, sessionId: "ses_parent", stopHookActive: true }), null, "the loop guard answers pass-through");
  } finally {
    await runtime.close();
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("activation is a separate call with resume true or delivery steer, and the base delivery never asks for it", async () => {
  const runtime = await fakeRuntime();
  const api = createOpencodeApi({ baseUrl: runtime.baseUrl });
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    await adapter.deliver({ sessionId: "ses_parent" }, { id: "itm_base", text: "read the ledger" }).run();

    const base = runtime.state.prompts.get("msg_itm_base");

    assert.equal(base.delivery, "queue");
    assert.equal(base.resume, false);

    const steered = await api.prompt({ sessionId: "ses_parent", id: "msg_act_steer", text: "read now", delivery: "steer", resume: true });

    assert.equal(steered.status, 200);
    assert.deepEqual(
      { delivery: runtime.state.prompts.get("msg_act_steer").delivery, resume: runtime.state.prompts.get("msg_act_steer").resume },
      { delivery: "steer", resume: true },
    );
    assert.equal(adapter.capabilities().activate.executor, "server", "activation is its own capability row");
  } finally {
    await runtime.close();
  }
});

test("an idle OpenCode worker that never pulled keeps its item pending after an activation attempt", async () => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const team = await import("../../../team/index.js");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-opencode-activate-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  const runtime = await fakeRuntime();
  const api = createOpencodeApi({ baseUrl: runtime.baseUrl });

  try {
    const repository = join(home, "repo");

    team.createTeam({
      repository,
      id: "t-act",
      lead: { host: "pi", runtime: "local", sessionId: "pi-lead-1" },
      members: [{ name: "opencode-worker", role: "backend", host: "opencode", runtime: "local", isolation: "worktree" }],
    });
    team.bindMember({ repository, teamId: "t-act", name: "opencode-worker", host: "opencode", runtime: "local", sessionId: "ses_parent" });

    const record = team.readTeam(repository, "t-act");
    team.writeTeam(repository, {
      ...record,
      members: record.members.map((member) => ({ ...member, items: [team.item({ id: "itm_idle", kind: "assignment", text: "read WS11-T5" })] })),
    });

    const run = await api.prompt({ sessionId: "ses_parent", id: "msg_itm_idle", text: "intercom item itm_idle is ready", delivery: "steer", resume: true });

    assert.equal(run.status, 200, "the runtime accepted the prompt");
    assert.equal(team.readTeam(repository, "t-act").members[0].items[0].state, "pending", "a queued or steered prompt is not a pull and not an acknowledgment");
  } finally {
    await runtime.close();
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});

test("no host gained a wake capability: opencode, codex and copilot unsupported, pi and claude a model instruction", async () => {
  const { createPiAdapter } = await import("../_pi.js");
  const { createClaudeAdapter } = await import("../_claude.js");
  const { createCodexAdapter } = await import("../_codex.js");
  const { createCopilotAdapter } = await import("../_copilot.js");
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-wake-hosts-"));
  const runtime = await fakeRuntime();

  try {
    const rows = [
      ["opencode", createOpencodeAdapter({ baseUrl: runtime.baseUrl })],
      ["codex", createCodexAdapter({ home })],
      ["copilot", createCopilotAdapter()],
      ["pi", createPiAdapter({ home })],
      ["claude", createClaudeAdapter({ home })],
    ];

    for (const [name, adapter] of rows) {
      const wake = adapter.capabilities().wake;

      assert.notEqual(wake.executor, "server", `${name} gains no server wake`);
      assert.notEqual(wake.executor, "hook", `${name} gains no hook wake`);
      assert.equal(["model", "unsupported"].includes(wake.executor), true, `${name} wake stays a model instruction or unsupported`);
    }

    assert.equal(createOpencodeAdapter({ baseUrl: runtime.baseUrl }).capabilities().wake.executor, "unsupported");
    assert.equal(createCodexAdapter({ home }).capabilities().wake.executor, "unsupported");
    assert.equal(createCopilotAdapter().capabilities().wake.executor, "unsupported");
  } finally {
    await runtime.close();
    rmSync(home, { recursive: true, force: true });
  }
});
