/** Exercise the CLI contract against an installed TokenSave release. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { findTokensave, initTokensave } from "../../../cli/_init-tokensave.js";
import { callTool } from "../_client.js";
import { applyEdit } from "../_edit.js";
import { probeTokensave } from "../_probe.js";
import { syncIndex } from "../_sync.js";

test("TokenSave discovery, status, edit, sync and fallback", { skip: process.env.RULE_MCP_TEST_TOKENSAVE !== "1" }, async (t) => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp live tokensave "));
  t.after(() => rmSync(root, { force: true, recursive: true }));

  const file = join(root, "example.js");
  const old = "export const original = 1;\n";
  const updated = "export const updated = 2;\n";
  execFileSync("git", ["init", "--quiet", "--initial-branch=main"], { cwd: root });
  assert.equal((await applyEdit(root, file, old)).source, "javascript");
  assert.ok(findTokensave(), "TokenSave must be available on PATH");
  assert.equal(initTokensave(root), "initialized");

  const status = await probeTokensave(root);
  assert.equal(status.available, true, status.diagnostic);
  assert.equal(typeof status.version, "string");
  assert.equal(typeof status.staleSeconds, "number");

  const rejected = await callTool("str_replace", { path: "example.js", old_str: "missing", new_str: "other" }, { projectDir: root });
  assert.equal(rejected.kind, "tool");
  assert.equal(readFileSync(file, "utf8"), old);

  assert.deepEqual(await applyEdit(root, file, updated), { changed: true, source: "tokensave" });
  assert.equal(readFileSync(file, "utf8"), updated);
  const sync = await syncIndex(root);
  assert.equal(sync.synced, true, sync.reason);
  const search = await callTool("search", { query: "updated", limit: 5 }, { projectDir: root });
  assert.equal(search.ok, true, search.error);
  assert.match(JSON.stringify(search.value), /updated/);

  const unsupported = await callTool("rule_mcp_nonexistent_tool", {}, { projectDir: root });
  assert.equal(unsupported.ok, false);
  assert.equal((await probeTokensave(root)).available, true, "one missing tool leaves status usable");
});
