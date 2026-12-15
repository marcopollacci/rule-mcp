/**
 * A reinstall over hooks `main` wrote must not churn them.
 *
 * Merge and uninstall find our entries by the marker, so the failure mode is a
 * line whose shape differs: merge appends it beside the one on disk and the user
 * runs every guard twice. One host family per test, on a POSIX launcher, which
 * is the shared path.
 */
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { LAUNCHER, MAIN_DOCUMENTS } from "./_hook-documents-main.fixture.mjs";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-hook-reinstall-"));

process.env.HOME = home;
process.env.USERPROFILE = home;

const { mergeHookDocument, stripHookDocument } = await import("../_hook-files.js");
const { HOOK_MARKER } = await import("../../../core/agents/_hook-commands.js");
const { withHooks, withoutHooks } = await import("../../../core/agents/_hooks.js");

const toJson = (document) => `${JSON.stringify(document, null, 2)}\n`;
const markers = (text) => text.split(HOOK_MARKER).length - 1;

for (const agent of ["claude", "codex", "gemini", "cursor", "kiro"]) {
  test(`${agent}: a reinstall over main's hooks is byte for byte the same file, and uninstall leaves none`, () => {
    const written = toJson(MAIN_DOCUMENTS[agent]);
    const rewritten = toJson(mergeHookDocument(agent, JSON.parse(written), LAUNCHER));

    assert.ok(markers(written) > 0, "main wrote hooks");
    assert.equal(rewritten, written, "the reinstall changes nothing");

    const stripped = stripHookDocument(agent, JSON.parse(rewritten));

    if (stripped === null) {
      assert.equal(agent, "kiro", "only Kiro's per-install file is wholly ours, and is deleted");

      return;
    }

    assert.equal(markers(toJson(stripped)), 0, `no ${HOOK_MARKER} left`);
    assert.equal(Object.keys(stripped.hooks ?? {}).length, 0, "no hook entries left");
  });
}

test("claude project: main's `serve guard` lines are replaced, not doubled, and uninstall leaves none", () => {
  const written = toJson(MAIN_DOCUMENTS["claude-project"]);
  const healed = toJson(withHooks(JSON.parse(written), LAUNCHER));

  assert.ok(written.includes(" serve guard "), "main wrote the server launcher");
  assert.equal(healed.includes("serve"), false);
  assert.equal(markers(healed), markers(written), "one entry per event, as before");
  assert.equal(healed, toJson(MAIN_DOCUMENTS.claude), "the project file heals into what the global install writes");

  const stripped = withoutHooks(JSON.parse(healed));

  assert.equal(markers(toJson(stripped)), 0, `no ${HOOK_MARKER} left`);
  assert.equal(Object.keys(stripped.hooks ?? {}).length, 0, "no hook entries left");
});
