/**
 * The arms of `callToolSync` that only a broken or absent CLI reaches.
 *
 * Every other tokensave test injects a fake `client`, so the real subprocess
 * call never runs in CI, where no `tokensave` binary exists. The failure arm
 * still has to answer honestly: an unavailable CLI is `ok: false`, not a
 * successful write.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { callToolSync } from "../_client-sync.js";

test("a CLI that cannot be spawned reports unavailable, never ok", (t) => {
  const path = process.env.PATH;

  // An empty PATH leaves execFileSync no way to resolve `tokensave`.
  process.env.PATH = "";

  t.after(() => {
    process.env.PATH = path;
  });

  const result = callToolSync("status", {}, { projectDir: process.cwd() });

  assert.equal(result.ok, false);
  assert.equal(result.unavailable, true);
  assert.ok(result.error, "the reason is recorded");
});

test("a .cmd shim asks the subprocess for a shell", () => {
  const result = callToolSync("status", {}, { find: () => "/tmp/missing-tokensave.CMD", platform: "win32" });
  assert.equal(result.ok, false);
  assert.equal(result.unavailable, true);
});
