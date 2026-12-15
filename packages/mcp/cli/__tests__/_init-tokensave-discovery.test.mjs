import { strict as assert } from "node:assert";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { findTokensave } from "../_init-tokensave.js";

test("discovers native Windows executables on a quoted PATH with spaces", (t) => {
  const root = mkdtempSync(join(tmpdir(), "tokensave discovery "));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const executable = join(root, "tokensave.EXE");
  writeFileSync(executable, "");
  assert.equal(findTokensave({ platform: "win32", path: `"${root}"`, pathExt: ".CMD;.EXE" }), executable);
});

test("discovers an executable on POSIX PATH", { skip: process.platform === "win32" }, (t) => {
  const root = mkdtempSync(join(tmpdir(), "tokensave discovery "));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const executable = join(root, "tokensave");
  writeFileSync(executable, "", { mode: 0o644 });
  assert.equal(findTokensave({ platform: "linux", path: root }), undefined);
  chmodSync(executable, 0o755);
  assert.equal(findTokensave({ platform: "linux", path: root }), executable);
});

test("discovers a Windows .cmd shim and prefers PATH extension order", (t) => {
  const root = mkdtempSync(join(tmpdir(), "tokensave discovery "));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const shim = join(root, "tokensave.CMD");
  writeFileSync(shim, "@echo off");
  assert.equal(findTokensave({ platform: "win32", path: root, pathExt: ".CMD;.EXE" }), shim);
});
