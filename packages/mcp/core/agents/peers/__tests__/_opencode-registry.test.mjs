/**
 * @module test/core/agents/peers/opencode-registry
 *
 * WS11: OpenCode joins the default registry only when a caller names its server.
 *
 * The background service picks its port at start and no page documents a default,
 * so the URL is supplied; `opencode api` is not a substitute because it exits 0
 * on HTTP 400 and prints a text line, which would read a refusal as success and
 * lose the 409 that proves an id was not reused.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

const { defaultAdapterRegistry, opencodeUrlOf } = await import("../index.js");

test("a named server puts OpenCode in the registry, and nothing else does", () => {
  const without = defaultAdapterRegistry({ home: "/tmp/none", opencodeUrl: "" });
  const withUrl = defaultAdapterRegistry({ home: "/tmp/none", opencodeUrl: "http://127.0.0.1:49374" });

  assert.equal(without.get("opencode"), null, "no URL, no adapter: the outbox is the fallback");
  assert.ok(withUrl.get("opencode"), "a URL is enough to reach the host");
  assert.equal(withUrl.get("opencode").host, "opencode");
  assert.deepEqual(withUrl.hosts(), ["claude", "codex", "copilot", "opencode", "pi"], "five hosts, one registry");
});

test("the URL comes from RULE_MCP_OPENCODE_URL and is trimmed", () => {
  assert.equal(opencodeUrlOf({ RULE_MCP_OPENCODE_URL: "  http://127.0.0.1:49374 \n" }), "http://127.0.0.1:49374");
  assert.equal(opencodeUrlOf({}), "", "unset means no adapter, never a guessed port");
});
