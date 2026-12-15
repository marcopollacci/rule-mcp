/**
 * @module scripts/__tests__/docs/prose-leak
 *
 * A nested template literal after a URL used to break the protector: `\\S+`
 * swallowed the closing backtick and a placeholder survived. The protector now
 * masks the whole template, so the pass succeeds without leaking a placeholder
 * (WS6-T1).
 */

import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("../../fix/prose/index.mjs", import.meta.url));

test("a nested template literal is protected without leaking a placeholder", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-prose-leak-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  // The shape that used to leak: a nested template literal after a URL.
  const source =
    'const target =\n  app.kind === "electron" ? `renderer http://localhost:${ports.web}` : `web http://localhost:${ports.web}${ports.api ? `  api http://localhost:${ports.api}` : ""}`;\n';
  const file = join(dir, "targets.mjs");

  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.org");
  writeFileSync(file, source);
  git("add", "targets.mjs");

  let failure;

  try {
    execFileSync(process.execPath, [SCRIPT, "--apply"], { cwd: dir, encoding: "utf8" });
    failure = null;
  } catch (error) {
    failure = `${error.stdout ?? ""}${error.stderr ?? ""}`;
  }

  assert.equal(failure, null, "the pass must succeed once the protector handles nesting");
  const written = readFileSync(file, "utf8");
  assert.ok(!written.includes("__FP_SPAN_"), "no placeholder may leak into the file");
  assert.ok(written.includes("api http://localhost:${ports.api}"), "the nested tail survives intact");
  assert.equal(written, source, "and no prose rule touches this line");
});
