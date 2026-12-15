/** The awaiting file-tree scan matches the sync fallback and tolerates a missing src directory. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { scanFileTreeAsync } from "../_scan-async.js";

test("scanFileTreeAsync returns an empty report without the source directory", async () => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-scan-async-"));

  try {
    assert.equal((await scanFileTreeAsync(root)).pass, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("scanFileTreeAsync walks the tree when the graph is absent", async () => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-scan-async-"));

  try {
    mkdirSync(join(root, "src/Button"), { recursive: true });
    writeFileSync(join(root, "src/Button/Button.js"), "");
    const report = await scanFileTreeAsync(root, { probe: () => ({ available: false }) });
    assert.equal(report.stats.totalFiles, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
