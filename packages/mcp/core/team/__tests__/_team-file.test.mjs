/**
 * @module test/core/team/team-file
 *
 * WS1-T1 to T3 of the intercom team plan: a team file with two roles loads, a
 * role the catalog does not ship is refused with the reason, a path resolves to
 * one owner, and two owners are refused instead of guessed.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { activeRoles } from "../../review/roles/index.js";
import { readTeamFile, teamProblems } from "../_team-file.js";
import { roleForPath, underPrefix } from "../_team-paths.js";

const root = mkdtempSync(join(tmpdir(), "rule-mcp-team-"));
const known = new Set(activeRoles().map((role) => role.id));

after(() => rmSync(root, { recursive: true, force: true }));

/** A team file at the repository root, and its path. */
function team(document) {
  const dir = join(root, ".context");

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "team.json"), JSON.stringify(document), "utf8");

  return join(dir, "team.json");
}

const base = {
  version: 1,
  roles: { backend: ["src/api/"], docs: ["docs/"] },
  members: [{ name: "worker-a", role: "backend", host: "pi", isolation: "worktree" }],
};

test("a team file with two roles loads and reports its repository root", () => {
  const result = readTeamFile(team(base), known);

  assert.equal(result.ok, true);
  assert.equal(result.root, root, "the root is where `.context` lives");
  assert.deepEqual(Object.keys(result.document.roles), ["backend", "docs"]);
});

test("a role the catalog does not ship is refused with the reason", () => {
  const result = readTeamFile(team({ ...base, roles: { nobody: ["src/"] } }), known);

  assert.equal(result.ok, false);
  assert.match(result.problems.join(" "), /"nobody" is not in the persona catalog/u);
});

test("a member without isolation is refused, because isolation has no default", () => {
  const problems = teamProblems({ ...base, members: [{ name: "w", role: "backend", host: "pi" }] }, known);

  assert.match(problems.join(" "), /must declare isolation/u);
});

test("a path resolves to its one owner, and two owners are refused", () => {
  assert.deepEqual(roleForPath(base, "src/api/users.js"), { role: "backend" });
  assert.deepEqual(roleForPath(base, "docs/plans/a.md"), { role: "docs" });
  assert.deepEqual(roleForPath(base, "README.md"), { roles: [] }, "an unclaimed path has no owner");
  assert.deepEqual(roleForPath({ roles: { backend: ["src/"], frontend: ["src/"] } }, "src/app.js"), { roles: ["backend", "frontend"] }, "two claims are reported, never resolved");
});

test("a prefix matches a directory boundary, not a name that starts with it", () => {
  assert.equal(underPrefix("src/api/users.js", "src/api/"), true);
  assert.equal(underPrefix("src/api", "src/api/"), true, "the directory itself is under its own prefix");
  assert.equal(underPrefix("src/apix/users.js", "src/api/"), false, "a longer name is not a child");
  assert.equal(underPrefix("docs/plans/a.md", "**/*.md"), true, "a glob is delegated to path.matchesGlob");
});
