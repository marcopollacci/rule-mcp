/**
 * @module test/installers/pi-guard-extension
 *
 * WS4-T7 of the team plan and WS3-T9: pi has no hook document and no hook
 * payload, so the extension this repository writes IS the hook. It was exported,
 * tested and never installed, which left pi with no guard at all.
 */

import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-pi-guard-"));

/** Run one installer call in its own process: HOME is read when `_paths.js` loads. */
function run(code, env = {}) {
  const child = spawnSync(process.execPath, ["--import", "./scripts/alias-hook.mjs", "--input-type=module", "-e", code], {
    cwd: new URL("../../../../../", import.meta.url).pathname,
    env: { ...process.env, HOME: home, USERPROFILE: home, PI_CODING_AGENT_DIR: join(home, ".pi", "agent"), RULE_MCP_NO_AUTOUPDATE: "1", ...env },
    encoding: "utf8",
  });

  assert.equal(child.status, 0, `${child.stdout}\n${child.stderr}`);

  return child.stdout;
}

test("installing pi writes the guard extension, and it pipes a payload", () => {
  const code = [
    'const { installPi } = await import("@mcp/cli/installers/_agents-cli.js");',
    'console.log(JSON.stringify(installPi({ entrypoint: "/bin/rule-mcp" }).map((r) => (typeof r === "string" ? r : r.file))));',
  ].join("\n");
  const files = JSON.parse(run(code));
  const guard = join(home, ".pi", "agent", "extensions", "rule-mcp-guard.js");

  assert.ok(files.includes(guard), "the guard extension is one of the files an install writes");
  assert.ok(existsSync(guard), "and it is on disk");

  const source = readFileSync(guard, "utf8");

  assert.match(source, /spawnSync/, "the guard reads a payload, so the extension pipes one");
  assert.match(source, /input: JSON\.stringify/, "the event travels on stdin");
  assert.match(source, /getSessionId/, "the session key comes from the runtime");
  assert.match(source, /"\/bin\/rule-mcp"/, "the launcher is the one this install used");
});

test("uninstalling pi removes the guard extension with the other two", () => {
  const code = [
    'const { uninstallClaude, uninstallPi } = await import("@mcp/cli/installers/_uninstall-clis.js");',
    "console.log(JSON.stringify(uninstallPi({})));",
    "void uninstallClaude;",
  ].join("\n");
  const files = run(code);
  const guard = join(home, ".pi", "agent", "extensions", "rule-mcp-guard.js");

  assert.ok(files.includes(guard), "the uninstall reports the file it removed");
  assert.equal(existsSync(guard), false, "and the file is gone");

  rmSync(home, { recursive: true, force: true });
});
