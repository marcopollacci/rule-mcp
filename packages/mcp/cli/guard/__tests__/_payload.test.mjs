/**
 * @module test/guard/payload
 *
 * WS13-T3: the guard reads the native payload of every host that sends one.
 * Claude, Codex, Cursor and Gemini carry `tool_input`; Copilot carries
 * `toolArgs` with `toolName` beside it, and a guard that reads only the first
 * shape leaves that host unguarded without saying so.
 */

import { strict as assert } from "node:assert";
import test from "node:test";

import { filePathsOf, toolInputOf, toolNameOf } from "../_payload.js";

test("the tool arguments arrive in whichever shape the host wrote", () => {
  const claude = { tool_input: { command: "git commit -m x" } };
  const copilot = { toolName: "bash", toolArgs: { command: "git commit -m x" } };

  assert.deepEqual(toolInputOf(claude), { command: "git commit -m x" });
  assert.deepEqual(toolInputOf(copilot), { command: "git commit -m x" });
  assert.deepEqual(toolInputOf(), {}, "a payload with neither shape is not a crash");
});

test("a payload that carries both prefers the one it names first", () => {
  assert.deepEqual(toolInputOf({ tool_input: { a: 1 }, toolArgs: { b: 2 } }), { a: 1 });
});

test("the tool name arrives in either spelling", () => {
  assert.equal(toolNameOf({ tool_name: "Write" }), "Write");
  assert.equal(toolNameOf({ toolName: "create" }), "create");
  assert.equal(toolNameOf(), "");
});

test("pi sends the arguments as `input`, and the guard sees them", () => {
  const pi = { toolName: "bash", input: { command: "pnpm test" }, session_id: "01a2", cwd: "/repo" };

  assert.deepEqual(toolInputOf(pi), { command: "pnpm test" }, "pi's shape is read like the others");
});

test("the file a write touches is found in every shape, including a patch", () => {
  const claude = { tool_input: { file_path: "/repo/src/a.js" } };
  const copilot = { toolName: "Write", toolArgs: { path: "src/b.js" } };
  const pi = { toolName: "write", input: { path: "src/c.js" } };
  const codex = {
    tool_name: "apply_patch",
    tool_input: { patch: "*** Begin Patch\n*** Update File: src/d.js\n@@\n-x\n+y\n*** Update File: src/e.js\n*** End Patch\n" },
  };

  assert.deepEqual(filePathsOf(claude), ["/repo/src/a.js"]);
  assert.deepEqual(filePathsOf(copilot), ["src/b.js"]);
  assert.deepEqual(filePathsOf(pi), ["src/c.js"]);
  assert.deepEqual(filePathsOf(codex), ["src/d.js", "src/e.js"], "a patch names every file it touches");
  assert.deepEqual(filePathsOf({ tool_input: { command: "ls" } }), [], "a shell command touches no path the guard can read");
  assert.deepEqual(filePathsOf(), []);
});
