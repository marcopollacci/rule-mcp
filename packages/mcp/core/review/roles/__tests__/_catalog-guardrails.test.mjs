/**
 * @module test/review/roles/catalog-guardrails
 *
 * The catalog invariants that `docs/18-personas.md` states in prose: one role
 * owns one axis, no alias belongs to two roles, and every evidence skill is a
 * skill this repository ships.
 *
 * They are guardrails, not style: `detectRole` returns the first name that
 * matches, so a duplicated alias silently steals a request from another role,
 * and an evidence skill that does not exist turns a persona into a citation of
 * nothing.
 */

import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { activeRoles } from "../index.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../../../../..");

/** Every name a role answers to, lowercased and trimmed. */
function namesOf(role) {
  return [role.id, role.id.replaceAll("-", " "), role.role, ...(role.aliases ?? [])].map((name) => String(name).toLowerCase().trim()).filter(Boolean);
}

test("no lens belongs to two roles", () => {
  const owner = new Map();

  for (const role of activeRoles()) {
    for (const raw of role.lenses ?? []) {
      const lens = String(raw).toLowerCase().trim();
      const previous = owner.get(lens);

      assert.equal(previous, undefined, `"${lens}" is claimed by both ${previous} and ${role.id}`);
      owner.set(lens, role.id);
    }
  }
});

test("no alias, id or title belongs to two roles", () => {
  const owner = new Map();

  for (const role of activeRoles()) {
    for (const name of namesOf(role)) {
      const previous = owner.get(name);

      assert.ok(previous === undefined || previous === role.id, `"${name}" names both ${previous} and ${role.id}`);
      owner.set(name, role.id);
    }
  }
});

test("every evidence skill names a skill this repository ships", () => {
  for (const role of activeRoles()) {
    for (const skill of role.evidenceSkills ?? []) {
      assert.ok(/^rule-[a-z0-9-]+$/.test(skill), `${role.id}: "${skill}" is not a skill name`);
      assert.ok(existsSync(join(ROOT, "skills", skill, "SKILL.md")), `${role.id}: skills/${skill}/SKILL.md does not exist`);
    }
  }
});
