/**
 * @module test/tokensave/edit
 *
 * Contract for the edit adapter: TokenSave first when the file exists and the
 * graph is available, a direct write otherwise, and never a silent overwrite
 * when the content is already what it should be.
 */
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { applyEdit } from "../_edit.js";

/** A scratch directory. */
const scratch = () => mkdtempSync(join(tmpdir(), "rule-mcp-edit-"));

test("applyEdit falls back when there is no graph", async () => {
  const root = scratch();
  const file = join(root, "a.js");

  writeFileSync(file, "old");

  try {
    const result = await applyEdit(root, file, "new", { probe: () => ({ available: false }) });

    assert.equal(result.source, "javascript");
    assert.equal(readFileSync(file, "utf8"), "new");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("applyEdit writes a new file directly", async () => {
  const root = scratch();
  const file = join(root, "new.js");

  try {
    const result = await applyEdit(root, file, "content", { probe: () => ({ available: true }) });

    assert.equal(result.source, "javascript");
    assert.equal(readFileSync(file, "utf8"), "content");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("applyEdit uses str_replace when the graph is available", async () => {
  const root = scratch();
  const file = join(root, "a.js");
  const calls = [];

  writeFileSync(file, "old");

  try {
    const result = await applyEdit(root, file, "new", {
      probe: () => ({ available: true }),
      client: (tool, args) => {
        calls.push({ tool, args });
        writeFileSync(file, args.new_str);

        return { ok: true, value: { ok: true } };
      },
    });

    assert.equal(result.source, "tokensave");
    assert.equal(calls[0].tool, "str_replace");
    assert.equal(calls[0].args.old_str, "old");
    assert.equal(calls[0].args.new_str, "new");
    assert.equal(readFileSync(file, "utf8"), "new");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("applyEdit refuses ambiguous results without overwriting the file", async () => {
  const root = scratch();
  const file = join(root, "a.js");
  writeFileSync(file, "old");

  try {
    for (const result of [
      { ok: false, error: "timeout" },
      { ok: true, value: {} },
    ]) {
      await assert.rejects(
        applyEdit(root, file, "new", {
          probe: () => ({ available: true }),
          client: () => result,
        }),
      );
      assert.equal(readFileSync(file, "utf8"), "old");
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("applyEdit reports no change when the content is identical", async () => {
  const root = scratch();
  const file = join(root, "a.js");
  const calls = [];

  writeFileSync(file, "same");

  try {
    const result = await applyEdit(root, file, "same", {
      probe: () => ({ available: true }),
      client: () => {
        calls.push(1);

        return { ok: true };
      },
    });

    assert.equal(result.changed, false);
    assert.equal(calls.length, 0, "an unchanged file never calls the graph");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
