/**
 * A TOML server entry and its sub-tables.
 *
 * The uninstall claimed success on a Codex config that still named the server five
 * times: the file carried `[mcp_servers.rule-mcp.tools.rule_tool_apply]` and never a
 * bare `[mcp_servers.rule-mcp]`, so the parent-only pattern matched nothing.
 */
import { strict as assert } from "node:assert";
import { test } from "node:test";

import { removeTomlBlock, upsertTomlBlock } from "../_writers-text.js";

const CONFIG = [
  "[features]",
  "prevent_idle_sleep = true",
  "",
  "[mcp_servers.rule-mcp]",
  'command = "node"',
  "",
  "[mcp_servers.rule-mcp.tools.rule_tool_apply]",
  'approval_mode = "approve"',
  "",
  "[mcp_servers.rule-mcp.tools.rule_tool_handoff]",
  'approval_mode = "approve"',
  "",
  "[hooks.state]",
  'trusted_hash = "sha256:abc"',
  "",
].join("\n");

test("the block and every sub-table go, and the rest of the file stays", () => {
  const removed = removeTomlBlock(CONFIG, "mcp_servers.rule-mcp");

  assert.equal(/mcp_servers\.rule-mcp/u.test(removed), false, "no table names the server");
  assert.match(removed, /\[features\]/u, "an unrelated table survives");
  assert.match(removed, /\[hooks\.state\]/u, "the table after the block survives");
});

test("a file with only sub-tables is cleaned too", () => {
  const subTablesOnly = CONFIG.split("\n")
    .filter((line) => !/^\[mcp_servers\.rule-mcp\]$/u.test(line))
    .filter((line) => !/^command = "node"$/u.test(line))
    .join("\n");

  assert.equal(/mcp_servers\.rule-mcp/u.test(removeTomlBlock(subTablesOnly, "mcp_servers.rule-mcp")), false);
});

test("a name that is a prefix of another server is left alone", () => {
  const both = `${CONFIG}\n[mcp_servers.rule-mcp-other]\ncommand = "x"\n`;

  const removed = removeTomlBlock(both, "mcp_servers.rule-mcp");

  assert.match(removed, /\[mcp_servers\.rule-mcp-other\]/u, "another server whose name starts the same survives");
});

test("removing a block the file never had changes nothing", () => {
  assert.equal(removeTomlBlock("[features]\nkeep = true\n", "mcp_servers.rule-mcp"), "[features]\nkeep = true\n");
});

test("an upsert after a removal writes one parent table again", () => {
  const removed = removeTomlBlock(CONFIG, "mcp_servers.rule-mcp");
  const again = upsertTomlBlock(removed, "mcp_servers.rule-mcp", 'command = "node"');

  assert.equal((again.match(/\[mcp_servers\.rule-mcp\]/gu) ?? []).length, 1);
});
