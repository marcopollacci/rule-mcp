/**
 * The Pi extension asked the way Pi asks it: through a real `input` event.
 *
 * `_help-emit.test.mjs` checks the source text and `_help-parity.test.mjs` the
 * blocks it carries. Neither fails when the handler stops matching, which is
 * what happened once the guard extension started prepending injected context to
 * every prompt: the anchored patterns no longer saw a `/` at position 0, so
 * `/rule-persona help` reached the template and cost a model turn.
 *
 * This file loads the generated source and dispatches events, so the assertion
 * covers what the host does rather than what the string looks like.
 */
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

import { commandHelp } from "../../core/agents/commands/index.js";
import { piHelpExtension } from "../installers/_help-emit.js";

/** The text a guard extension puts in front of every prompt it sees. */
const GUARD_CONTEXT = "rule-mcp first. compression on. no subagents.";

/**
 * Load the generated extension with its host import replaced by a stub.
 *
 * The source is the artifact Pi runs, so the test runs that artifact: a stub
 * `Text` class is the only substitution, because `@earendil-works/pi-tui` is
 * resolved by the host and not from a temp directory.
 *
 * @returns {Promise<{ run: (text: string) => Promise<{ action: string } | undefined>, entries: Array<{ type: string, data: { text: string } }> }>}
 */
async function loadExtension() {
  const source = piHelpExtension().replace('import { Text } from "@earendil-works/pi-tui";', "class Text { constructor(text) { this.text = text; } }");
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-help-"));
  const file = join(dir, "rule-mcp-help.mjs");

  writeFileSync(file, source, "utf8");

  const { default: factory } = await import(pathToFileURL(file).href);
  const handlers = [];
  const entries = [];
  const pi = {
    appendEntry: (type, data) => entries.push({ type, data }),
    on: (name, handler) => handlers.push({ name, handler }),
    registerEntryRenderer: () => {},
  };

  factory(pi);

  return {
    entries,
    run: (text) => handlers.find((handler) => handler.name === "input").handler({ text }, { cwd: process.cwd() }),
  };
}

/**
 * Put a stand-in `rule-mcp` on PATH, so `/rule-state` runs without the server.
 *
 * @returns {string} the screen the stand-in prints
 */
function stubCli() {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-cli-"));
  const file = join(dir, "rule-mcp");
  const screen = "rule-mcp state: stub screen";

  writeFileSync(file, `#!/bin/sh\nprintf '%s\\n' "${screen}"\n`, "utf8");
  chmodSync(file, 0o755);
  mkdirSync(dir, { recursive: true });
  process.env.PATH = `${dir}${delimiter}${process.env.PATH}`;

  return screen;
}

test("the Pi extension answers /rule-persona help after a guard prepends context", async () => {
  const { entries, run } = await loadExtension();
  const result = await run(`${GUARD_CONTEXT}\n\n/rule-persona help`);

  assert.deepEqual(result, { action: "handled" }, "the model turn is skipped");
  assert.equal(entries.length, 1, "one entry carries the block");
  assert.equal(entries[0].data.text, commandHelp("rule-persona"), "the block is the CLI usage text");
});

test("the Pi extension answers /rule-state after a guard prepends context", async () => {
  const screen = stubCli();
  const { entries, run } = await loadExtension();
  const result = await run(`${GUARD_CONTEXT}\n\n/rule-state`);

  assert.deepEqual(result, { action: "handled" }, "the model turn is skipped");
  assert.equal(entries.at(-1).data.text, screen, "the screen is the CLI answer");
});

test("the Pi extension leaves a non-help argument to the template", async () => {
  const { run } = await loadExtension();
  const result = await run(`${GUARD_CONTEXT}\n\n/rule-persona qa`);

  assert.deepEqual(result, { action: "continue" });
});

test("the Pi extension leaves a prompt that only mentions a command alone", async () => {
  const { run } = await loadExtension();
  const result = await run(`${GUARD_CONTEXT}\n\nrefactor the help emitter please`);

  assert.deepEqual(result, { action: "continue" });
});
