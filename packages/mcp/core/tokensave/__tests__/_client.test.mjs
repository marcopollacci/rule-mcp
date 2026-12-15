/**
 * @module test/tokensave/client
 *
 * Contract for the TokenSave CLI client: envelope parsing, argument mapping,
 * and the single unavailable result that callers branch on.
 */
import { strict as assert } from "node:assert";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { findExecutable, findTokensaveBinary, tokensaveCommand } from "../_bin.js";

import { callTool, isUnavailable, parseToolEnvelope, TokensaveUnavailableError } from "../_client.js";

test("parseToolEnvelope unwraps the MCP text envelope as JSON", () => {
  const parsed = parseToolEnvelope({ content: [{ type: "text", text: '{"node_count":3}' }] });

  assert.deepEqual(parsed, { node_count: 3 });
});

test("parseToolEnvelope returns raw text when the payload is not JSON", () => {
  const parsed = parseToolEnvelope({ content: [{ type: "text", text: "plain" }] });

  assert.equal(parsed, "plain");
});

test("parseToolEnvelope tolerates an empty envelope", () => {
  assert.equal(parseToolEnvelope({}), null);
});

test("callTool maps arguments to --json --args --project", async () => {
  const calls = [];
  const exec = async (file, args) => {
    calls.push({ file, args });

    return { stdout: JSON.stringify({ content: [{ type: "text", text: '{"ok":true}' }] }) };
  };
  const result = await callTool("status", { only: "x" }, { projectDir: "/tmp/p", exec });

  assert.equal(result.ok, true);
  assert.deepEqual(result.value, { ok: true });
  assert.deepEqual(calls[0].args, ["tool", "status", "--json", "--args", '{"only":"x"}', "--project", "/tmp/p"]);
});

test("callTool returns the unavailable result when the binary is missing", async () => {
  const exec = async () => {
    const error = new Error("spawn tokensave ENOENT");

    error.code = "ENOENT";

    throw error;
  };
  const result = await callTool("status", {}, { exec });

  assert.equal(result.ok, false);
  assert.equal(result.unavailable, true);
  assert.equal(isUnavailable(result), true);
});

test("callTool reports a command failure as unavailable without throwing", async () => {
  const exec = async () => {
    const error = new Error("exit 1");

    error.stderr = "unknown tool";

    throw error;
  };
  const result = await callTool("nope", {}, { exec });

  assert.equal(result.ok, false);
  assert.equal(result.unavailable, true);
  assert.match(result.error, /unknown tool/);
});

test("TokensaveUnavailableError carries the reason", () => {
  const error = new TokensaveUnavailableError("no binary");

  assert.equal(error.name, "TokensaveUnavailableError");
  assert.equal(error.message, "no binary");
});

test("callTool distinguishes MCP errors from malformed output", async () => {
  const request = (stdout) => callTool("status", {}, { exec: async () => ({ stdout }) });
  const denied = await request(JSON.stringify({ isError: true, content: [{ type: "text", text: "denied" }] }));
  assert.equal(denied.ok, false);
  assert.equal(denied.kind, "tool");
  assert.equal(denied.error, "denied");
  assert.equal((await request('{"content":{}}')).kind, "malformed");
  assert.equal((await request("invalid JSON")).kind, "malformed");
});

test("callTool passes cancellation and the configured timeout to the subprocess", async () => {
  const { signal } = new AbortController();
  const result = await callTool(
    "status",
    {},
    {
      signal,
      timeoutMs: 42,
      exec: async (file, argv, options) => {
        assert.equal(options.signal, signal);
        assert.equal(options.timeout, 42);
        return { stdout: '{"content":[{"type":"text","text":"ok"}]}' };
      },
    },
  );
  assert.equal(result.ok, true);
});

test("callTool reports the negative tool payload used by str_replace", async () => {
  const result = await callTool(
    "str_replace",
    {},
    {
      exec: async () => ({
        stdout: JSON.stringify({
          content: [{ type: "text", text: '{"ok":false,"message":"old_str not found"}' }],
        }),
      }),
    },
  );

  assert.equal(result.kind, "tool");
  assert.equal(result.error, "old_str not found");
});

test("findExecutable resolves a POSIX binary and skips a missing directory", (t) => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-bin-"));
  const binary = join(root, "tokensave");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(binary, "");
  chmodSync(binary, 0o755);
  assert.equal(findTokensaveBinary({ platform: "linux", path: root }), binary);
  assert.equal(findTokensaveBinary({ platform: "linux", path: join(root, "missing") }), undefined);
  assert.equal(findExecutable("tokensave", { platform: "linux", path: "" }), undefined);
});

test("tokensaveCommand resolves a Windows .cmd shim through a shell", (t) => {
  const root = mkdtempSync(join(tmpdir(), "rule-mcp-bin-win-"));
  const shim = join(root, "tokensave.CMD");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(shim, "@echo off");
  assert.equal(findTokensaveBinary({ platform: "win32", path: root, pathExt: ".CMD;.EXE" }), shim);
  const command = tokensaveCommand(["tool", "status"], { platform: "win32", env: { PATH: root, PATHEXT: ".CMD" } });
  assert.equal(command.file, shim);
  assert.equal(command.shell, true);
  assert.equal(tokensaveCommand(["sync"], { platform: "linux", env: { PATH: "" } }).file, "tokensave");
});
