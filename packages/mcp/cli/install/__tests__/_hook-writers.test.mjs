import assert from "node:assert/strict";
import { test } from "node:test";

const { codexHooks, cursorHooks, geminiHooks, guardCommand, kiroHooks, opencodePlugin, piExtension } = await import("../_hook-writers.js");

const launcher = { command: "/bin/rule-mcp" };

test("the guard line quotes a launcher path with spaces and carries the marker", () => {
  const line = guardCommand({ command: "/opt/rule mcp/bin/rule-mcp" }, "bash");

  assert.match(line, /^"\/opt\/rule mcp\/bin\/rule-mcp" guard --send bash {2}# rule-mcp-guard$/);
});

test("the guard line writes a Windows path with forward slashes and quotes it", () => {
  const line = guardCommand({ command: String.raw`C:\Program Files\nodejs\node.exe`, args: [String.raw`C:\Users\me\rule-mcp\bin\rule-mcp.js`] }, "bash", "win32");

  assert.match(line, /^"C:\/Program Files\/nodejs\/node\.exe" "C:\/Users\/me\/rule-mcp\/bin\/rule-mcp\.js" guard --send bash {2}# rule-mcp-guard$/);
});

test("the guard line leaves a POSIX backslash alone: not rewritten, not quoted", () => {
  for (const platform of ["linux", "darwin"]) {
    assert.equal(guardCommand({ command: String.raw`/tmp/a\b.js` }, "bash", platform), String.raw`/tmp/a\b.js guard --send bash  # rule-mcp-guard`);
  }
});

test("Cursor gets its camelCase events, flat hooks and tool matchers", () => {
  const document = cursorHooks(launcher);

  assert.equal(document.version, 1);
  assert.deepEqual(Object.keys(document.hooks), ["preToolUse", "postToolUse", "sessionStart", "beforeSubmitPrompt"]);
  assert.equal(document.hooks.preToolUse[0].matcher, "Shell");
  assert.match(document.hooks.preToolUse[1].command, /guard --send structure/);
  assert.match(document.hooks.postToolUse[0].command, /guard --send write/);
  assert.equal(document.hooks.sessionStart[0].matcher, undefined);
});

test("Kiro gets standalone PascalCase hooks with command actions", () => {
  const document = kiroHooks(launcher);
  const triggers = document.hooks.map((hook) => hook.trigger);

  assert.equal(document.version, "v1");
  assert.deepEqual(triggers, ["PreToolUse", "PreToolUse", "PostToolUse", "SessionStart", "UserPromptSubmit"]);
  assert.equal(document.hooks[0].matcher, "shell");
  assert.equal(document.hooks[0].action.type, "command");
  assert.match(document.hooks[0].action.command, /guard --send bash/);
  assert.equal(
    document.hooks.every((hook) => hook.enabled),
    true,
  );
});

test("Gemini keeps the BeforeTool and AfterTool matcher groups", () => {
  const hooks = geminiHooks(launcher);

  assert.equal(hooks.BeforeTool.length, 2);
  assert.match(hooks.BeforeTool[0].hooks[0].command, /guard --send bash/);
  assert.match(hooks.BeforeTool[1].hooks[0].command, /guard --send structure/);
  assert.match(hooks.AfterTool[0].hooks[0].command, /guard --send write/);
});

test("Codex nests the events under hooks and matches its own tool names", () => {
  const document = codexHooks(launcher);

  assert.deepEqual(Object.keys(document), ["hooks"]);
  assert.deepEqual(Object.keys(document.hooks), ["PreToolUse", "PostToolUse", "SessionStart", "UserPromptSubmit", "Stop", "SessionEnd"]);
  assert.equal(document.hooks.PreToolUse[0].matcher, "Bash");
  assert.equal(document.hooks.PostToolUse[0].hooks[0].type, "command");
  assert.match(
    document.hooks.PreToolUse[0].hooks[0].command,
    /^env RULE_MCP_HOOK_HOST=codex \/bin\/rule-mcp guard --send bash/,
    "Codex hooks tag the host so ask encodes without turn_id",
  );
});

test("Codex handlers carry statusMessage so /hooks shows a name", () => {
  const document = codexHooks(launcher);
  const titles = Object.values(document.hooks)
    .flat()
    .flatMap((group) => group.hooks.map((hook) => hook.statusMessage));

  assert.deepEqual(titles, [
    "rule-mcp: guard bash",
    "rule-mcp: guard structure",
    "rule-mcp: guard write",
    "rule-mcp: session start",
    "rule-mcp: prompt submit",
    "rule-mcp: stop",
    "rule-mcp: session-end",
  ]);
  assert.equal(
    titles.every((title) => typeof title === "string" && title.trim().length > 0),
    true,
    "blank statusMessage falls back to Unnamed hook in the Codex browser",
  );
});

test("the OpenCode plugin calls the guard subcommands", () => {
  const source = opencodePlugin(launcher);

  assert.match(source, /tool\.execute\.before/);
  assert.match(source, /tool\.execute\.after/);
  assert.match(source, /"guard"/);
  assert.match(source, /"structure"/);
});

test("the Pi extension hands the guard a payload, and covers the four events it documents", () => {
  const source = piExtension(launcher);

  assert.match(source, /spawnSync/, "the guard reads a payload on stdin, so the extension pipes one");
  assert.match(source, /input: JSON\.stringify/, "the event and the session identity reach the guard");
  assert.match(source, /sessionManager\?\.getSessionId/, "pi has no hook payload, so the extension takes the session id from the runtime");
  assert.match(source, /rule_tool_impersonation/u, "the extension binds every persona switch to the pi session id");
  assert.match(source, /input\.sessionId = id/u, "and the host session id overrides any supplied id");

  for (const [event, kind] of [
    ["tool_call", "bash"],
    ["tool_result", "write"],
    ["session_start", "session-start"],
    ["input", "prompt-submit"],
    ["agent_before_settle", "stop"],
  ]) {
    assert.ok(source.includes(`pi.on("${event}"`), `${event} is subscribed`);
    assert.match(source, new RegExp(`"${kind}"`, "u"), `${event} runs the ${kind} guard`);
  }

  assert.match(source, /action: "transform"/, "the injected items arrive as a transformed input");
  assert.match(source, /continue: true/, "an undelivered item can continue the turn instead of ending it");
});

test("the Pi extension acts on the guard's decision instead of discarding it", () => {
  const source = piExtension(launcher);

  assert.match(source, /WRITES\.has\(name\) \? "structure" : name === "bash" \? "bash"/, "a write is checked structurally, a shell is checked as a command");
  assert.match(source, /permissionDecision/, "the answer is read");
  assert.match(source, /block: true/, "a deny blocks the tool call, which pi documents");
  assert.match(source, /ctx\.ui\.confirm/, "an ask reaches a person, which pi documents");
  assert.match(source, /typeof ctx\?\.ui\?\.confirm !== "function"/, "a host with no prompt passes through instead of hanging");
});
