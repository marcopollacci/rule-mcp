/** Coverage edges for plan location and ordering helpers. */
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { commandDefinition } from "../../../core/agents/commands/index.js";
import { fromPlan, mtimeOf, ordered, phaseOf, slugOf, workstreamIndex } from "../_step-locate.js";

test("phase keys, slugs and mtimes cover numeric, code, missing and fallback branches", () => {
  assert.equal(phaseOf("fase 4"), "4");
  assert.equal(phaseOf("phase 2"), "2");
  assert.equal(phaseOf("ws3"), "WS3");
  assert.equal(phaseOf("nothing"), "");
  assert.equal(slugOf("/x/_plan-name.md"), "plan-name");
  assert.equal(mtimeOf("/missing/plan.md"), 0);
  assert.throws(() => commandDefinition("rule-unknown"), /Unknown command/u);
});

test("fromPlan and ordering cover open, closed, missing phase and unknown graph", () => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-next-edges-"));
  const dir = join(root, "docs/plans");
  mkdirSync(dir, { recursive: true });
  const openFile = join(dir, "_demo.md");
  const closedFile = join(dir, "_done.md");
  writeFileSync(openFile, "# demo\n\n## WS1 One\n\n- [ ] WS1-T1 do it\n");
  writeFileSync(closedFile, "# done\n\n## WS1 One\n\n- [x] WS1-T1 done\n");
  try {
    assert.equal(workstreamIndex("# demo\n## WS1 One\n", "WS1"), 1);
    assert.equal(workstreamIndex("# demo\n## WS 1\n", "1"), 1);
    assert.equal(fromPlan(openFile).status, "found");
    assert.equal(fromPlan(openFile, "WS1").status, "found");
    assert.equal(fromPlan(closedFile).status, "closed");
    assert.equal(fromPlan(closedFile, "WS1").status, "closed");
    assert.equal(fromPlan(openFile, "WS9").status, "missing");
    assert.ok(Array.isArray(ordered(root, [openFile, closedFile])));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
