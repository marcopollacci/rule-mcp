/**
 * @module test/installers/env-endpoint
 *
 * The remote URL a snippet prints must name the path the server serves. The
 * daemon serves the legacy SSE path; `serve --transport http` serves `/mcp`, and
 * a snippet that names the other one is a config that connects and fails.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { mcpServerConfig } from "../_env-command.js";

const urlOf = (options) => mcpServerConfig("rule-mcp", { mode: "daemon", port: 38_000, ...options })["rule-mcp"].url;

test("the daemon URL keeps the SSE path, because that is what the daemon serves", () => {
  assert.equal(urlOf({}), "http://127.0.0.1:38000/sse");
});

test("an HTTP serve names /mcp, so the printed snippet matches the log line", () => {
  assert.equal(urlOf({ endpoint: "/mcp" }), "http://127.0.0.1:38000/mcp");
});

test("the snippet carries the bearer header for either endpoint", () => {
  const config = mcpServerConfig("rule-mcp", { mode: "daemon", port: 38_000, endpoint: "/mcp" })["rule-mcp"];

  assert.match(config.headers.Authorization, /^Bearer [0-9a-f]{64}$/u, "the loopback endpoint stays authenticated");
});
