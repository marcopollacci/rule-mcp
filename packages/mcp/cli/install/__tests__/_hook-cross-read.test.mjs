/**
 * @module test/install/hook-cross-read
 *
 * WS13-T8: two writers must not fight over one event. Copilot is the host that
 * also reads a repository's `.claude/settings.json`, so this pins three things:
 * every writable host resolves the path its installer writes, a Copilot write
 * never strips a Claude entry, and the overlap is stated where the host table
 * states mechanisms.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { hookFile, mergeHookDocument, stripHookDocument } from "../_hook-files.js";
import { HOOK_HOSTS, hookSupport } from "../_hook-hosts.js";

const launcher = { command: "/bin/rule-mcp" };

test("every writable host resolves the file its installer writes", () => {
  const missing = Object.entries(HOOK_HOSTS)
    .filter(([, support]) => support.writable)
    .filter(([agent]) => hookFile(agent) === null)
    .map(([agent]) => agent);

  assert.deepEqual(missing, [], `a writable host with no path writes nothing: ${missing.join(", ")}`);
});

test("Copilot writes its own user-level file, never into .claude", () => {
  const file = hookFile("copilot");

  assert.match(file, /\.copilot\/hooks\/rule-mcp\.json$/u);
  assert.doesNotMatch(file, /\.claude/u, "the cross-read is Claude's file; writing it would be a second install");
});

test("a Copilot uninstall removes only the entries Copilot marked", () => {
  const mixed = { hooks: { ...mergeHookDocument("claude", {}, launcher).hooks, ...mergeHookDocument("copilot", {}, launcher).hooks } };
  const stripped = stripHookDocument("copilot", mixed);
  const claude = mergeHookDocument("claude", {}, launcher);

  for (const [event, entries] of Object.entries(claude.hooks)) {
    assert.deepEqual(stripped.hooks[event], entries, `${event}: the Claude entry survives a Copilot uninstall`);
  }

  assert.equal(stripped.hooks.preToolUse, undefined, "Copilot's own preToolUse entries are gone, and the emptied event with them");
});

test("the two installs write different files", () => {
  assert.notEqual(hookFile("claude"), hookFile("copilot"), "one file per host is what keeps a removal from reaching another install");
});

test("the overlap is documented where the host table states its mechanism", () => {
  assert.match(hookSupport("copilot").reason, /\.claude\/settings\.json/u, "a reader is told which file is read twice");
});
