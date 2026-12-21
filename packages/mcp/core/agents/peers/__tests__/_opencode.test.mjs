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
