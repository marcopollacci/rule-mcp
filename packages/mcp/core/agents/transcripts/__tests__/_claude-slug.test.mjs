/**
 * @module test/agents/transcripts/claude-slug
 *
 * Claude Code names a project's transcript directory by turning every
 * non-alphanumeric character of the path into a dash, so a worktree under
 * `.claude/worktrees` and any dotted directory must map the same way.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { listSessions } = await import("../index.js");
const { slugsFor } = await import("../_fs.js");
const home = mkdtempSync(join(tmpdir(), "rule-mcp-claude-slug-home-"));

test.after(() => rmSync(home, { recursive: true, force: true }));

test("the claude slug turns every non-alphanumeric character into a dash, as Claude Code does", () => {
  assert.equal(slugsFor("/Users/me/app/.claude/worktrees/busy-x1").claude, "-Users-me-app--claude-worktrees-busy-x1");
  assert.equal(slugsFor(".").claude, slugsFor(process.cwd()).claude, "a relative directory is resolved first");
});

test("an old-slug claude project directory is still read as fallback", () => {
  const legacyDir = join(home, ".claude", "projects", "-Users-me-app.v2");

  mkdirSync(legacyDir, { recursive: true });
  writeFileSync(join(legacyDir, "old.jsonl"), `${JSON.stringify({ type: "user", message: { content: "a" } })}\n`);

  assert.deepEqual(
    listSessions({ agent: "claude", projectDir: "/Users/me/app.v2", home }).sessions.map((session) => session.id),
    ["old"],
    "a dotted path's old slug transcript is still read",
  );
});

test("a claude session in a worktree under a dotted directory is listed", () => {
  const projectDir = join(mkdtempSync(join(tmpdir(), "rule-mcp-claude-slug-wt-")), ".claude", "worktrees", "busy-x1");
  const dir = join(home, ".claude", "projects", projectDir.replaceAll(/[^a-zA-Z0-9]/gu, "-"));

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "wt.jsonl"), `${JSON.stringify({ type: "user", message: { content: "a" } })}\n`);

  assert.deepEqual(
    listSessions({ agent: "claude", projectDir, home }).sessions.map((session) => session.id),
    ["wt"],
  );
});
