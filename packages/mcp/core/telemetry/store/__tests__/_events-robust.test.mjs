/** WS2-T5: malformed lines lose only their bad prefix, and concurrent appends keep whole lines. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { strict as assert } from "node:assert";
import test from "node:test";

import { withHome as withHomePrefix } from "rule-mcp-shared";

import { appendEvents, eventsFile, readEvents } from "../index.js";

test("a malformed line is skipped and valid lines around it stay; a bad prefix loses only itself", () => {
  withHomePrefix(() => {
    const file = eventsFile();

    mkdirSync(dirname(file), { recursive: true });

    writeFileSync(file, '{"ts":1,"tool":"a"}\nnot json at all\n{"ts":2,"tool":"b"}\n{"ts":3,"tool":"c"}\n');

    assert.deepEqual(
      readEvents().map((event) => event.ts),
      [1, 2, 3],
      "the malformed line is skipped, its neighbours stay",
    );

    writeFileSync(file, '{"ts":1,"tool":"a"}\n{"ts":2,"tool":"b"}\n{"ts":3,"tool":"partial');

    assert.deepEqual(
      readEvents().map((event) => event.ts),
      [1, 2],
      "a partial trailing write keeps the line before it",
    );

    writeFileSync(file, '{"ts":1,"tool":"a"}\n{"ts":2,"tool":"cut{"ts":4,"tool":"d"}\n');

    assert.deepEqual(
      readEvents().map((event) => event.ts),
      [1, 4],
      "a bad prefix is skipped instead of the whole line",
    );
  }, "rule-mcp-events-robust-");
});

test("two child processes appending at once produce only whole JSON lines", async () => {
  const home = mkdtempSync(join(tmpdir(), "rule-mcp-events-race-"));
  const previousHome = process.env.RULE_MCP_HOME;
  const moduleUrl = new URL("../index.js", import.meta.url).href;
  const aliasHook = fileURLToPath(new URL("../../../../../../scripts/alias-hook.mjs", import.meta.url));
  const perChild = 40;
  const child = (name) =>
    `const { appendEvents } = await import(${JSON.stringify(moduleUrl)});
for (let n = 0; n < ${perChild}; n += 1) {
  appendEvents([{ ts: n, tool: "${name}", text: "payload ".repeat(40) + n }]);
}`;
  const write = (name) =>
    new Promise((resolve, reject) => {
      const proc = spawn(process.execPath, ["--import", aliasHook, "--input-type=module", "-e", child(name)], {
        stdio: ["ignore", "ignore", "pipe"],
        env: { ...process.env, RULE_MCP_HOME: home },
      });
      let stderr = "";

      proc.stderr.on("data", (chunk) => {
        stderr += chunk;
      });
      proc.on("error", reject);
      proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${name} exited ${code}: ${stderr}`))));
    });

  await Promise.all([write("writer-a"), write("writer-b")]);

  process.env.RULE_MCP_HOME = home;

  const lines = readFileSync(eventsFile(), "utf8").split("\n").filter(Boolean);

  if (previousHome === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previousHome;
  }
  rmSync(home, { recursive: true, force: true });

  assert.equal(lines.length, perChild * 2, "every event is one line");
  assert.ok(
    lines.every((line) => {
      try {
        JSON.parse(line);
        return true;
      } catch {
        return false;
      }
    }),
    "no two events share a line",
  );
});
