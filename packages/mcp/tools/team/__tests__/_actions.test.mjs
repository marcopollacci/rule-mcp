/**
 * @module test/tools/team/actions
 *
 * The dispatcher reaches every action the schema names: `acknowledge` is the one
 * the Stop continuation asks for, so a member must be able to call it.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-actions-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };

process.env.RULE_MCP_HOME = home;
process.env.HOME = home;
process.env.USERPROFILE = home;

const { runTeamAction } = await import("../_actions.js");
const { TEAM_ACTIONS } = await import("../_assign.js");
const { readTeam, writeTeam } = await import("../../../core/team/index.js");

after(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  rmSync(home, { recursive: true, force: true });
});

const repository = join(home, "repo");

test("every action the schema names is dispatched", () => {
  for (const action of TEAM_ACTIONS) {
    assert.doesNotMatch(runTeamAction({ action, repository, teamId: "none" }).text, /is not a team action/u, action);
  }
});

test("a member acknowledges a delivered item through the tool", () => {
  writeTeam(repository, {
    id: "t-ack",
    repository,
    lead: { host: "claude", runtime: "local", sessionId: "lead-1" },
    members: [
      {
        name: "worker",
        role: "backend",
        host: "claude",
        runtime: "local",
        sessionId: "sess-ack",
        items: [{ id: "itm_1", kind: "note", text: "read me", state: "delivered" }],
      },
    ],
  });

  const answer = runTeamAction({ action: "acknowledge", repository, teamId: "t-ack", caller: "sess-ack", ids: ["itm_1"] });

  assert.equal(answer.isError, false, answer.text);
  assert.equal(readTeam(repository, "t-ack").members[0].items[0].state, "acknowledged");
});
