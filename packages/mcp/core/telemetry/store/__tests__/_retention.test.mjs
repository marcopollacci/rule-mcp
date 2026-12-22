/** WS2-T2: maintain sweeps project directories whose raw log and rollup are both expired. */
import { existsSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import test from "node:test";

import { withHome as withHomePrefix } from "rule-mcp-shared";

import { projectsRoot } from "@mcp/cli/paths/index.js";

import { maintain } from "../index.js";

const DAY_MS = 86_400_000;

test("maintain deletes an expired project directory and keeps a fresh one", () => {
  withHomePrefix(() => {
    const now = Date.now();
    const root = projectsRoot();
    const expired = join(root, "expired-project");
    const fresh = join(root, "fresh-project");

    for (const dir of [expired, fresh]) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "telemetry.jsonl"), "{}\n");
      writeFileSync(join(dir, "telemetry-rollup.json"), "[]");
    }

    const old = new Date(now - 8 * DAY_MS);

    utimesSync(join(expired, "telemetry.jsonl"), old, old);
    utimesSync(join(expired, "telemetry-rollup.json"), old, old);

    const result = maintain({ now });

    assert.equal(existsSync(expired), false, "the project with expired log and rollup is gone");
    assert.equal(existsSync(join(fresh, "telemetry.jsonl")), true, "the fresh project keeps its log");
    assert.equal(result.swept, 1, "the sweep reports the removed project");
  }, "rule-mcp-retention-");
});
