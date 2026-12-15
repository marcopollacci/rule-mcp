/** Closeout: completed audits/reviews/plans fold into ADRs and leave the tree. */
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { buildHandoff } from "../_build.js";
import { archiveCompletedDocs } from "../_closeout.js";
import { AUTHOR, seed } from "./_closeout.fixture.mjs";

test("archive writes one ADR per doc, refreshes the index, deletes sources", () => {
  const dir = seed();
  const { archived, skipped } = archiveCompletedDocs(dir, { author: AUTHOR });

  assert.equal(archived.length, 3, "plan, review and its audit archive");
  assert.deepEqual(skipped, [], "nothing skipped");
  assert.equal(archived[0].adrNumber, 1, "numbering starts at one");

  const body = readFileSync(join(dir, "docs/adr", archived[0].adrFile), "utf8");

  assert.match(body, /^# 001: Close out /m, "the Nygard title records the closeout");
  assert.match(body, /^## Decision$/m, "the template sections render");

  const index = readFileSync(join(dir, "docs/adr/ADR.md"), "utf8");

  assert.match(index, /Close out/, "the index names the new ADR");

  for (const doc of archived) {
    assert.equal(existsSync(join(dir, doc.path)), false, `${doc.path} leaves the tree`);
  }

  assert.equal(existsSync(join(dir, "docs/plans/open.md")), true, "open work stays");
  rmSync(dir, { recursive: true, force: true });
});

test("a non-English doc is skipped and kept on disk", () => {
  const dir = seed();

  writeFileSync(join(dir, "docs/plans/piano.md"), "# piano di lavoro senza eccezioni\n\nStatus: `done`\n\n- [x] **Passo 1**: fatto tutto.\n");

  const { archived, skipped } = archiveCompletedDocs(dir, { author: AUTHOR });

  assert.equal(archived.length, 3, "the English docs still archive");
  assert.equal(skipped.length, 1, "the Italian plan is reported");
  assert.equal(skipped[0].path, "docs/plans/piano.md");
  assert.match(skipped[0].reason, /English/i, "the reason names the gate");
  assert.equal(existsSync(join(dir, "docs/plans/piano.md")), true, "the file is kept");
  rmSync(dir, { recursive: true, force: true });
});

test("every mode archives and names the ADR", async () => {
  for (const mode of ["close-session", "handoff"]) {
    const root = seed();
    const built = await buildHandoff({ projectDir: root, mode, maxTokens: 0, format: "full" });

    assert.match(built.text, /### Closeout/, `${mode} carries the section`);
    assert.match(built.text, /docs\/plans\/done\.md.*ADR 00\d/, `${mode} links doc to ADR`);
    assert.equal(built.stats.archived, 3, `${mode} counts the archived docs`);
    assert.equal(existsSync(join(root, "docs/plans/done.md")), false, `${mode} deletes the sources`);
    assert.equal(existsSync(join(root, "docs/plans/open.md")), true, `${mode} keeps open work`);

    rmSync(root, { recursive: true, force: true });
  }
});
