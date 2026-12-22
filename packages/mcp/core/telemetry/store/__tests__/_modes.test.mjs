/** WS3-T2: telemetry files are written mode 0600, not the 0644 umask default. */
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import test from "node:test";

import { appendEvents, eventsFile, rollup, rollupFile, writeEvents } from "../index.js";
import { exportFlight } from "../../flight/index.js";

const modeOf = (file) => statSync(file).mode & 0o777;

test("the event log, rollup and export files are mode 0600", () => {
  if (process.platform === "win32") {
    return;
  }

  const home = mkdtempSync(join(tmpdir(), "rule-mcp-modes-"));
  const previous = process.env.RULE_MCP_HOME;

  process.env.RULE_MCP_HOME = home;

  try {
    const now = Date.now();

    appendEvents([{ ts: now - 8 * 86_400_000, tool: "rule_tool" }]);
    assert.equal(modeOf(eventsFile()), 0o600, "the appended event log is private");

    writeEvents([{ ts: now - 86_400_000, tool: "rule_tool" }]);
    assert.equal(modeOf(eventsFile()), 0o600, "rewriting the event log keeps it private");

    rollup({ now });
    assert.equal(modeOf(rollupFile()), 0o600, "the rollup file is private");

    const exported = exportFlight({ exportedAt: now, keep: true });

    assert.equal(modeOf(exported.file), 0o600, "an exported flight file is private");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_HOME;
    } else {
      process.env.RULE_MCP_HOME = previous;
    }
    rmSync(home, { recursive: true, force: true });
  }
});
