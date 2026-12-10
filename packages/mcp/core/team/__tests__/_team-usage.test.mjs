/**
 * @module test/core/team/team-usage
 *
 * WS7-T4: the team screen names what each member spent, with the transcript
 * reader that host already has, and names the reason when it has none.
 *
 * The readers are per project, not per session, so a host with two members gets
 * one number for both and says so. A number that silently repeats is a number a
 * lead reads as per-member.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-team-usage-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { memberUsage } = await import("../_team-usage.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

const projectDir = "/projects/usage";

/** One pi session with two assistant calls, written where the pi reader looks. */
function piTranscript(sessions = 1) {
  const dir = join(home, ".pi", "agent", "sessions", "--projects-usage--");

  mkdirSync(dir, { recursive: true });

  for (let n = 0; n < sessions; n += 1) {
    const row = (usage) => JSON.stringify({ type: "message", timestamp: "2026-12-09T10:00:00.000Z", message: { role: "assistant", model: "m", usage } });
    const usage = { input: 1200, output: 300, cacheRead: 400, cacheWrite: 0, reasoning: 10, cost: { total: 0.5 } };

    writeFileSync(join(dir, `sess-${n}.jsonl`), `${row(usage)}\n${row(usage)}\n`, "utf8");
  }
}

test("a member with a readable host transcript carries its spend", () => {
  piTranscript();

  const line = memberUsage({ member: { host: "pi", sessionId: "sess-0" }, projectDir, home });

  assert.match(line, /^usage: /u);
  assert.match(line, /2 calls/u, "the calls the reader counted");
  assert.match(line, /2\.4k in/u, "input tokens, compacted");
  assert.match(line, /600 out/u, "output tokens");
  assert.match(line, /\$1\.00/u, "cost when the transcript carries it");
});

test("two members on one host get the host's project tally, and the line says so", () => {
  const shared = { hostCount: { pi: 2 } };
  const first = memberUsage({ member: { host: "pi", sessionId: "sess-0" }, projectDir, home, ...shared });
  const second = memberUsage({ member: { host: "pi", sessionId: "sess-1" }, projectDir, home, ...shared });

  assert.equal(first, second, "one reader, one project: the number cannot differ per member");
  assert.match(first, /project tally/u, "and the screen does not present it as per-member");
});

test("a host with no reader prints the reason the registry states", () => {
  const line = memberUsage({ member: { host: "copilot", sessionId: "s" }, projectDir, home });

  assert.match(line, /^usage: /u);
  assert.match(line, /copilot/iu, "the host is named");
  assert.match(line, /process logs/u, "the registry's own reason, not a guess");
});

test("a readable host that ran nothing here says so instead of printing zero", () => {
  const line = memberUsage({ member: { host: "claude", sessionId: "s" }, projectDir, home });

  assert.match(line, /no transcript/u, "a missing transcript is not a spend of zero");
});

test("a member who is not bound to a session yet has nothing to measure", () => {
  const line = memberUsage({ member: { host: "pi", sessionId: null }, projectDir, home });

  assert.match(line, /not bound to a session/u);
});
