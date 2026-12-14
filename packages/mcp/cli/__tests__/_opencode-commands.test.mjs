/**
 * opencode's plugin owns the `rule-*` command names.
 *
 * A file command shadows a plugin command of the same name (measured on 2.5.1:
 * the file body ran, the plugin never did), and a file command puts its expanded
 * template in the user turn. So the rendered bodies sit in a data directory
 * opencode does not scan, and the plugin registers them: help is answered before
 * a message exists, and a normal invocation forwards the body itself.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { COMMAND_FILE_SHAPE, opencodeHelpPlugin } from "../installers/_help-emit.js";
import { HELP_TOKENS, OPENCODE_HELP_COMMAND, buildHelpSurface } from "../installers/_help-surface.js";
import { resolveCommandTargets } from "../../core/agents/command-targets/index.js";
import { listAgentCommands, renderAgentCommand } from "../../core/agents/commands/index.js";

const HOME = "/zz/home";
const DIR = "/zz/home/.config/opencode/rule-mcp/commands";

test("the plugin reads the directory the command sync writes", () => {
  const [target] = resolveCommandTargets({ agent: "opencode", home: HOME });

  assert.equal(target.dir, DIR, "one directory, named once");
  assert.ok(opencodeHelpPlugin(target.dir).includes(`const COMMANDS_DIR = ${JSON.stringify(DIR)}`), "and the installer bakes it in");
});

test("the plugin registers what it finds under its own name", () => {
  const source = opencodeHelpPlugin(DIR);

  assert.match(source, /editor\.add\(\{/u, "commands are registered through the documented transform");
  assert.match(source, /name: command\.name/u, "the file name is the command name");
  assert.match(source, /entry\.endsWith\("\.md"\)/u, "only the rendered Markdown is read");
});

test("help is answered before a message exists", () => {
  const source = opencodeHelpPlugin(DIR);

  assert.match(source, /HELP_TOKENS\.has\(/u, "the same tokens Pi matches");
  assert.match(source, /session\.synthetic\(/u, "the block goes in as synthetic input");
  assert.match(source, /Print the block below verbatim/u, "the turn copies the block, it does not paraphrase it");
});

test("anything else forwards the body with the typed text", () => {
  const source = opencodeHelpPlugin(DIR);

  assert.match(source, /session\.prompt\(/u, "a real invocation still runs the command");
  assert.match(source, /replaceAll\("\$ARGUMENTS"/u, "the placeholder is substituted here, not by the host");
});

test("a project command is read from the session's directory, not the server's", () => {
  // ctx.location.directory is the directory opencode was started in; two
  // sessions on one server can sit in two projects.
  const source = opencodeHelpPlugin(DIR);

  assert.match(source, /session\.get\(\{ sessionID \}\)/u, "the session names its own directory");
  assert.match(source, /\.opencode", "rule-mcp", "commands"/u, "the project set has the same layout as the global one");
  assert.match(source, /readOne\(projectDir\(await directoryOf\(ctx, sessionID\)\)/u, "the project copy wins at run time");
});

test("the parser reads exactly what the opencode renderer writes", () => {
  const command = listAgentCommands().find((entry) => entry.argumentHint);
  const file = renderAgentCommand(command, "opencode", { helpGuard: "none" });
  const match = COMMAND_FILE_SHAPE.exec(file);

  assert.ok(match, "the frontmatter and the body are found");
  assert.equal(JSON.parse(match[1]), `${command.argumentHint} \u2014 ${command.description}`, "the hint rides in the description, as opencode shows it");
  assert.ok(match[2].includes("$ARGUMENTS"), "the body keeps the placeholder the plugin substitutes");
});

test("the help map and the tokens stay the single surface", () => {
  const source = opencodeHelpPlugin(DIR);

  assert.ok(source.includes(JSON.stringify(HELP_TOKENS)), "the plugin tests the tokens Pi's extension tests");
  assert.match(source, new RegExp(`name: "${OPENCODE_HELP_COMMAND}"`, "u"), "and still answers /rule-help");

  for (const entry of buildHelpSurface()) {
    assert.ok(source.includes(entry.name), `${entry.name}: the plugin knows the command`);
  }
});
