/**
 * @module test/core/agents/peers/opencode-claim
 *
 * WS11-T4: the caller chooses the session id, writes the intercom marker, and a
 * retry finds the session instead of forking a second one.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { createOpencodeAdapter } from "../_opencode.js";
import { fakeRuntime } from "./_opencode.fixture.mjs";

test("a claim uses the id the caller chose, and a retry returns the same session", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });
  const before = runtime.state.rows.length;

  try {
    const first = await adapter.claim({ id: "ses_claimed", title: "video-engine", projectDir: "/projects/a", role: "backend", peer: "lead" });
    const second = await adapter.claim({ id: "ses_claimed", title: "video-engine", projectDir: "/projects/a", role: "backend", peer: "lead" });

    assert.equal(first.ok, true);
    assert.equal(first.created, true, "the first call creates the session");
    assert.equal(second.ok, true);
    assert.equal(second.created, false, "the same id on a retry returns the session instead of forking one");
    assert.equal(runtime.state.rows.length, before + 1, "one session exists, not two");

    const row = runtime.state.rows.at(-1);

    assert.equal(row.id, "ses_claimed", "the caller's id is the id");
    assert.deepEqual(row.metadata.intercom, { chat: "video-engine", role: "backend", peer: "lead" }, "the claim marker a roster writes");
  } finally {
    await runtime.close();
  }
});

test("a claim resolves by its marker, so discovery does not depend on a generated title", async () => {
  const runtime = await fakeRuntime();
  const adapter = createOpencodeAdapter({ baseUrl: runtime.baseUrl });

  try {
    await adapter.claim({ id: "ses_marked", title: "Renamed later", projectDir: "/projects/a", role: "qa", peer: "lead" });

    const found = await adapter.discover({ name: "Renamed later", projectDir: "/projects/a" });

    assert.equal(found.status, "found");
    assert.equal(found.session.sessionId, "ses_marked");
  } finally {
    await runtime.close();
  }
});
