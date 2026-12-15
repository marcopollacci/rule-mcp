import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { probeTokensave, TOKENSAVE_DIR } from "../_probe.js";

test("uses the active branch reported by the public status tool", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-probe-branches-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  mkdirSync(join(root, TOKENSAVE_DIR));
  writeFileSync(
    join(root, TOKENSAVE_DIR, "branch-meta.json"),
    JSON.stringify({
      branches: { other: { last_synced_at: 3000 }, main: { last_synced_at: 1000 } },
    }),
  );
  const probe = await probeTokensave(root, { status: async () => ({ active_branch: "main", version: "8.0.0" }) });
  assert.equal(probe.available, true);
  assert.equal(probe.branch, "main");
});

/** A scratch project with a local marker and, optionally, legacy branch metadata on disk. */
function indexed(t, branches) {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-probe-branches-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  mkdirSync(join(root, TOKENSAVE_DIR));
  if (branches !== undefined) {
    writeFileSync(join(root, TOKENSAVE_DIR, "branch-meta.json"), JSON.stringify({ branches }));
  }
  return root;
}

test("active branch is null without branch metadata", async (t) => {
  const probe = await probeTokensave(indexed(t), { status: async () => ({ version: "7.19.1" }) });

  assert.equal(probe.available, true);
  assert.equal(probe.branch, null);
  assert.equal(probe.parentBranch, null);
});

test("active branch is null when branches is not an object", async (t) => {
  const probe = await probeTokensave(indexed(t, "not-an-object"), { status: async () => ({ active_branch: null, parent_branch: null }) });

  assert.equal(probe.branch, null);
  assert.equal(probe.parentBranch, null);
});

test("active branch is null for an empty branches map", async (t) => {
  const probe = await probeTokensave(indexed(t, {}), { status: async () => ({}) });

  assert.equal(probe.branch, null);
  assert.equal(probe.parentBranch, null);
});

test("active branch picks the branch status reports, not the most recently synced one on disk", async (t) => {
  const root = indexed(t, {
    stable: { parent: "main", last_synced_at: 1000 },
    main: { parent: null, last_synced_at: 2000 },
    stale: { parent: "main", last_synced_at: 500 },
  });
  const probe = await probeTokensave(root, { status: async () => ({ active_branch: "stable", parent_branch: "main" }) });

  assert.equal(probe.branch, "stable");
  assert.equal(probe.parentBranch, "main");
});
