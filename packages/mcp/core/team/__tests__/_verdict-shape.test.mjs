/**
 * @module test/core/team/verdict-shape
 *
 * WS6-T3: the record answers the three facts the sidecar plan writes once - the
 * batch, the gate that ran and the one instruction the peer runs next.
 *
 * The sidecar body is the one place that shape is written; this file holds the
 * record against it, so a field renamed on either side fails here instead of
 * drifting quietly. The record calls the batch `batchId` because every adapter
 * and screen already does, and the mapping is asserted rather than assumed.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-verdict-shape-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { assignStep, submitStep } = await import("../../../tools/team/_assign.js");
const { bindMember, createTeam, readTeam } = await import("../_team-record.js");
const { recordVerdict } = await import("../_verdict.js");
const { VERDICT_FIELDS } = await import("../../agents/commands/_bodies-sidecar.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repository");

/** One team, one worker bound to a session, one submitted step. */
function submitted() {
  mkdirSync(join(repository, "src/api"), { recursive: true });
  writeFileSync(join(repository, "src/api/users.js"), "export const a = 1;\n");

  createTeam({
    repository,
    id: "shape",
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [{ name: "backend-a", role: "backend", host: "pi", runtime: "local", isolation: "worktree" }],
  });
  bindMember({ repository, teamId: "shape", name: "backend-a", host: "pi", runtime: "local", sessionId: "sess-1" });
  assignStep({ repository, teamId: "shape", caller: "lead-1", member: "backend-a", plan: "work.md", step: "WS1-T2", prefixes: ["src/api/"] });
  submitStep({ repository, teamId: "shape", caller: "sess-1", member: "backend-a", evidence: "docs/reviews/work.md", changed: ["src/api/users.js"] });
}

test("the verdict carries the sidecar's three facts, and a verdict with no instruction is refused", () => {
  submitted();

  const recorded = recordVerdict({
    repository,
    teamId: "shape",
    caller: "sess-2",
    member: "backend-a",
    outcome: "pass",
    gate: "pnpm test",
    batchId: "batch-9",
    next: "open the pull request against the base branch",
  });
  const verdict = readTeam(repository, "shape").members[0].assignment.verdict;

  assert.equal(recorded.ok, true);
  assert.equal(verdict.next, "open the pull request against the base branch", "the instruction is recorded with the verdict");
  // The sidecar writes the shape once; the record names the batch `batchId`
  // because every adapter and screen already does, and this test is where the
  // two vocabularies are held together.
  const mapped = { batch: verdict.batchId, gate: verdict.gate, next: verdict.next };

  for (const field of VERDICT_FIELDS) {
    assert.equal(typeof mapped[field], "string", `${field} is part of the recorded verdict`);
    assert.notEqual(mapped[field], "", `${field} carries a value`);
  }

  const refused = recordVerdict({ repository, teamId: "shape", caller: "sess-2", member: "backend-a", outcome: "pass", gate: "pnpm test", batchId: "batch-10" });

  assert.equal(refused.ok, false, "a verdict without the one instruction is refused");
  assert.match(refused.reason, /next/u, "and the refusal names the field");
});
