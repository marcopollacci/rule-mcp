/**
 * The command files an install writes are files this project owns, so an uninstall
 * has to remove them: a machine that reinstalls the skills keeps finding 22 stale
 * `/rule-*` files from the previous run, and the host lists commands whose body no
 * longer matches this build.
 *
 * Ownership is the `rule` namespace inside a directory an install resolves to, the
 * same rule the skills uninstall uses. A file the user wrote is not `rule-*`, so it
 * survives.
 */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { commandFileNames, removeCommandFiles } from "../_targets-remove.js";

const seed = (dir, name) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), "---\ndescription: x\n---\nbody\n");
};

test("the owned names are the commands this build writes, in every format", () => {
  const names = commandFileNames();

  assert.ok(names.has("rule.md"), "the router command is owned");
  assert.ok(names.has("rule-team.md"), "a generated slash command is owned");
  assert.ok(names.has("rule.toml"), "the toml format is owned");
  assert.equal(names.has("caveman.md"), false, "another tool's command is not ours");
});

test("every generated command file is removed, and a user's own file survives", () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-cmd-rm-"));

  try {
    seed(dir, "rule.md");
    seed(dir, "rule-team.md");
    seed(dir, "rule.toml");
    seed(dir, "caveman.md");

    const removed = removeCommandFiles({ dirs: [dir] });

    assert.deepEqual(
      removed.map((path) => path.split("/").pop()),
      ["rule-team.md", "rule.md", "rule.toml"],
    );
    assert.equal(existsSync(join(dir, "caveman.md")), true, "a hand-written command survives");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a second run is a no-op, and dry-run reports without deleting", () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-cmd-rm2-"));

  try {
    seed(dir, "rule-state.md");

    assert.deepEqual(removeCommandFiles({ dirs: [dir], dryRun: true }).length, 1);
    assert.equal(existsSync(join(dir, "rule-state.md")), true, "dry run deletes nothing");

    assert.equal(removeCommandFiles({ dirs: [dir] }).length, 1);
    assert.deepEqual(removeCommandFiles({ dirs: [dir] }), [], "the second run finds nothing");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a missing directory is a no-op", () => {
  assert.deepEqual(removeCommandFiles({ dirs: [join(tmpdir(), "rule-mcp-absent-dir")] }), []);
});
