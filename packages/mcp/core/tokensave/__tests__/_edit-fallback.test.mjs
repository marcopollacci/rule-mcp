/**
 * @module test/tokensave/edit-fallback
 *
 * The direct-write fallback of the edit adapter: it is taken only when the
 * edit tool never ran (missing binary or missing tool) and the original bytes
 * are still on disk.
 */
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { applyEdit } from "../_edit.js";

/** A scratch directory. */
const scratch = () => mkdtempSync(join(tmpdir(), "rule-mcp-edit-"));

test("applyEdit falls back for a missing tool only if the original bytes still match", async (t) => {
  const root = scratch();
  const file = join(root, "a.js");
  t.after(() => rmSync(root, { force: true, recursive: true }));
  writeFileSync(file, "old");
  const probe = () => ({ available: true });
  const unsupported = { ok: false, kind: "unsupported", error: "unknown tool" };

  assert.equal((await applyEdit(root, file, "new", { probe, client: () => unsupported })).source, "javascript");
  await assert.rejects(
    applyEdit(root, file, "next", {
      probe,
      client: () => {
        writeFileSync(file, "concurrent");
        return unsupported;
      },
    }),
    /unknown tool/,
  );
  assert.equal(readFileSync(file, "utf8"), "concurrent");
});

test("applyEdit falls back when the TokenSave binary is missing", async (t) => {
  const root = scratch();
  const file = join(root, "a.js");
  t.after(() => rmSync(root, { force: true, recursive: true }));
  writeFileSync(file, "old");

  const result = await applyEdit(root, file, "new", {
    probe: () => ({ available: true }),
    client: () => ({ ok: false, unavailable: true, kind: "transport", code: "ENOENT", error: "spawn tokensave ENOENT" }),
  });

  assert.equal(result.source, "javascript");
  assert.equal(readFileSync(file, "utf8"), "new");
});
