/**
 * @module test/intercom-outbox
 *
 * WS5 of the intercom sidecar plan: the fallback file a harness with no channel
 * coordinates through. One line per message, append-only, and two writers at
 * once must not interleave two messages into one line.
 *
 * The reader that matters is a later session: it tails the file and has to be
 * able to tell one message from the next without knowing who wrote it.
 */

import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const root = mkdtempSync(join(tmpdir(), "rule-mcp-outbox-"));

after(() => {
  rmSync(root, { recursive: true, force: true });
});

const { appendMessage, outboxPath, tailMessages } = await import("../agents/_outbox.js");
const { OUTBOX } = await import("../agents/_intercom-hosts.js");

test("a message is one line, in the file the table names", () => {
  const file = outboxPath({ root });

  assert.equal(file, join(root, OUTBOX), "the fallback path is the one the channel table names");

  const line = appendMessage({ root, from: "sidecar", to: "peer", text: "batch 12: gate red.\nsecond line\n\nthird" });

  assert.equal(readFileSync(file, "utf8"), `${line}\n`, "one message is one line, whatever the text carried");
  assert.match(line, /sidecar -> peer/u, "the line names both ends");
  assert.match(line, /batch 12: gate red\. second line third/u, "the newlines are folded into the line");
});

test("tail reads the last messages in file order", () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-outbox-tail-"));

  for (const n of [1, 2, 3]) {
    appendMessage({ root: dir, from: "sidecar", to: "peer", text: `message ${n}` });
  }

  assert.deepEqual(
    tailMessages({ root: dir, count: 2 }).map((line) => line.replace(/^.*?sidecar -> peer: /u, "")),
    ["message 2", "message 3"],
    "the tail is the newest lines, oldest first",
  );
  assert.deepEqual(tailMessages({ root: dir, count: 10 }).length, 3, "a shorter file answers what it has");
  assert.deepEqual(tailMessages({ root: join(dir, "absent"), count: 3 }), [], "a file that does not exist is empty, not an error");

  rmSync(dir, { recursive: true, force: true });
});

test("two writers appending at once never interleave a line", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-outbox-race-"));
  const moduleUrl = new URL("../agents/_outbox.js", import.meta.url).href;
  const lines = 40;
  const child = (name) =>
    `import { appendMessage } from ${JSON.stringify(moduleUrl)};
for (let n = 0; n < ${lines}; n += 1) {
  appendMessage({ root: process.argv[1], from: "${name}", to: "peer", text: "payload ".repeat(40) + "n=" + n });
}`;
  const write = (name) =>
    new Promise((resolve, reject) => {
      const proc = spawn(process.execPath, ["--input-type=module", "-e", child(name), dir], { stdio: ["ignore", "ignore", "pipe"] });
      let stderr = "";

      proc.stderr.on("data", (chunk) => {
        stderr += chunk;
      });
      proc.on("error", reject);
      proc.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${name} exited ${code}: ${stderr}`))));
    });

  await Promise.all([write("sidecar"), write("peer")]);

  const file = join(dir, OUTBOX);
  const written = readFileSync(file, "utf8").split("\n").filter(Boolean);

  assert.ok(existsSync(file), "both writers appended to one file");
  assert.equal(written.length, lines * 2, "every message is one line");
  assert.ok(
    written.every((line) => /^- \S+ (sidecar|peer) -> peer: payload( payload)* n=\d+$/u.test(line)),
    "no two messages share a line",
  );

  for (const name of ["sidecar", "peer"]) {
    assert.equal(written.filter((line) => line.includes(` ${name} -> `)).length, lines, `${name} wrote its own count`);
  }

  rmSync(dir, { recursive: true, force: true });
});
