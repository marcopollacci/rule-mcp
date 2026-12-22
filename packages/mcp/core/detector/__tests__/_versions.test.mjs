/** The majors a check runs against: where they are read and when one is unknown. */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import { projectVersions } from "../_versions.js";

const box = mkdtempSync(join(tmpdir(), "rule-mcp-versions-"));

/** The Angular major alone. */
const angularMajor = (location) => projectVersions(location).angular;

after(() => rmSync(box, { recursive: true, force: true }));

/** Write one JSON file under the sandbox and return its directory. */
function manifest(path, content) {
  const file = join(box, path, "package.json");

  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));

  return dirname(file);
}

test("the lowest major a range allows is the one a template must support", () => {
  const cases = { "^17.3.0": 17, "~16.2.1": 16, "22.3.3": 22, ">=15.0.0 <18": 15, "^16.0.0 || ^17.0.0": 16, "^17.0.0 || ^16.0.0": 16, "v18.0.0": 18, "20.x": 20 };

  for (const [range, major] of Object.entries(cases)) {
    assert.equal(angularMajor({ projectDir: manifest("range", { dependencies: { "@angular/core": range } }) }), major, range);
  }
});

test("a workspace or npm prefix does not hide the range", () => {
  for (const range of ["workspace:^16.0.0", "npm:@angular/core@16.2.0"]) {
    assert.equal(angularMajor({ projectDir: manifest("prefix", { dependencies: { "@angular/core": range } }) }), 16, range);
  }
});

test("an alternative with no lowest major leaves the version unknown", () => {
  assert.equal(angularMajor({ projectDir: manifest("open", { dependencies: { "@angular/core": "<16 || ^18.0.0" } }) }), undefined);
});

test("a library declares Angular as a peer or a dev dependency", () => {
  assert.equal(angularMajor({ projectDir: manifest("peer", { peerDependencies: { "@angular/core": "^16.0.0" } }) }), 16);
  assert.equal(angularMajor({ projectDir: manifest("dev", { devDependencies: { "@angular/core": "^19.0.0" } }) }), 19);
});

test("a range with no number falls back to the installed package", () => {
  const project = manifest("catalog", { dependencies: { "@angular/core": "catalog:angular17" } });

  assert.equal(angularMajor({ projectDir: project }), undefined, "nothing installed, nothing known");
  manifest("catalog/node_modules/@angular/core", { version: "16.2.12" });
  assert.equal(angularMajor({ projectDir: project }), 16);
});

test("in a workspace the package that owns the file wins over the root", () => {
  const root = manifest("workspace", { devDependencies: { "@angular/core": "^22.0.0" } });
  const app = manifest("workspace/apps/old", { dependencies: { "@angular/core": "^16.0.0" } });

  manifest("workspace/apps/plain", { name: "plain" });
  assert.equal(angularMajor({ projectDir: root, fileName: "apps/old/src/card.component.html" }), 16, "relative path");
  assert.equal(angularMajor({ projectDir: box, fileName: join(app, "src", "card.component.html") }), 16, "absolute path");
  assert.equal(angularMajor({ projectDir: root, fileName: "apps/plain/src/card.component.html" }), 22, "no Angular there, look above");
  assert.equal(angularMajor({ projectDir: root, fileName: join(box, "elsewhere", "card.html") }), 22, "a file outside falls back to the project");
});

test("no manifest, a broken one or one without Angular is unknown, never an error", () => {
  assert.equal(angularMajor({ projectDir: join(box, "missing") }), undefined);
  assert.equal(angularMajor({ projectDir: manifest("broken", "{ not json") }), undefined);
  assert.equal(angularMajor({ projectDir: manifest("react", { dependencies: { react: "^19.0.0" } }) }), undefined);
  assert.deepEqual(projectVersions({ projectDir: join(box, "missing") }), {}, "an unknown version is left out");
});

test("TypeScript comes from the manifest and Node from what the package supports", () => {
  const library = manifest("library", { engines: { node: ">=14.18" }, devDependencies: { typescript: "~5.9.0" } });

  writeFileSync(join(library, ".nvmrc"), "v24.1.0\n");
  assert.deepEqual(projectVersions({ projectDir: library }), { typescript: 5, node: 14 }, "engines wins over .nvmrc");
});

test("without engines Node comes from the version file, and an alias is unknown", () => {
  const app = manifest("app", { name: "app" });

  writeFileSync(join(app, ".nvmrc"), "v12.22.0\n");
  assert.equal(projectVersions({ projectDir: app }).node, 12);
  writeFileSync(join(app, ".nvmrc"), "lts/*\n");
  assert.equal(projectVersions({ projectDir: app }).node, undefined);
  writeFileSync(join(app, ".node-version"), "18\n");
  assert.equal(projectVersions({ projectDir: app }).node, 18);
});
