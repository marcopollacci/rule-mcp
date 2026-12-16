/** Rules that declare `since`: skipped below that version, checked at it and when it is unknown. */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import "./_install.fixture.mjs";
import { writeGuardrailReport } from "../../../cli/guard/_write-check.js";
import { loadLayerGuardrails } from "../../layers/_guardrails.js";
import { checkCode } from "../index.js";

/** One violation per rule that depends on a version. */
const VIOLATIONS = {
  "js-node-protocol": { skill: "rule-styleguide-javascript", since: { node: 16 }, fileName: "a.js", code: 'import fs from "fs";\n' },
  "js-prefer-replace-all": { skill: "rule-styleguide-javascript", since: { node: 15 }, fileName: "a.js", code: 'const a = b.replace(/x/g, "y");\n' },
  "ts-no-explicit-any": { skill: "rule-styleguide-typescript", since: { typescript: 3 }, fileName: "a.ts", code: "const a: any = 1;\n" },
  "angular-no-legacy-control-flow": { skill: "rule-frontend-angular", since: { angular: 17 }, fileName: "a.html", code: '<p *ngIf="a">x</p>\n' },
};

test("every rule that declares since is covered here", async () => {
  const declared = [...(await loadLayerGuardrails()).values()].flatMap((entry) => entry.guardrails).filter((rule) => rule.since);

  assert.deepEqual(
    Object.fromEntries(declared.map((rule) => [rule.id, rule.since]).sort()),
    Object.fromEntries(
      Object.entries(VIOLATIONS)
        .map(([id, { since }]) => [id, since])
        .sort(),
    ),
  );
});

for (const [id, { skill, since, fileName, code }] of Object.entries(VIOLATIONS)) {
  test(`${id} follows the project version`, () => {
    const fires = (versions) => checkCode(skill, code, { fileName, versions }).failed.some((rule) => rule.id === id);
    const [[name, major]] = Object.entries(since);

    assert.equal(fires({ [name]: major - 1 }), false, "below: the fix does not exist");
    assert.equal(fires({ [name]: major }), true, "at the version that brings it");
    assert.equal(fires({}), true, "unknown is checked");
    assert.equal(fires(), true, "a caller that passes no versions is checked");
    assert.equal(fires({ other: 1 }), true, "another package says nothing");
  });
}

test("the write hook reads the versions of the file's own project", async () => {
  const project = mkdtempSync(join(tmpdir(), "rule-mcp-since-hook-"));
  const file = join(project, "a.js");
  const report = async (node) => {
    writeFileSync(join(project, "package.json"), JSON.stringify({ engines: { node } }));

    return (await writeGuardrailReport({ file_path: file })).report;
  };

  try {
    writeFileSync(file, VIOLATIONS["js-prefer-replace-all"].code);
    assert.doesNotMatch(await report(">=14"), /js-prefer-replace-all/);
    assert.match(await report(">=20"), /js-prefer-replace-all/);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
