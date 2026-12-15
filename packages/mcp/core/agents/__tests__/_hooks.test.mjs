/** Cache promotion and the agent hook registry: entries, merge, removal. */
import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const state = mkdtempSync(join(tmpdir(), "rule-mcp-promote-"));

test.before(() => {
  process.env.RULE_MCP_STATE_DIR = state;
  delete process.env.RULE_MCP_NO_CACHE;
});

test.after(() => {
  rmSync(state, { recursive: true, force: true });
  delete process.env.RULE_MCP_STATE_DIR;
});

const { cacheGet, cachePrime, cacheClear, cacheKey, cacheLookup, cacheStore, promotableEntries, MIN_HITS } = await import("../../../core/cache/tool-cache/index.js");
const { HOOK_EVENTS, hookEntries, isCommitCommand, isMigrationCommand, withHooks, withoutHooks } = await import("../_hooks.js");
const { shellLine, shellWord } = await import("../_hook-commands.js");

test("cachePrime stores only under an empty key and reports it", () => {
  cacheClear();
  const key = cacheKey("rule_tool", { prompt: "first" });
  assert.equal(cachePrime("rule_tool", { prompt: "first" }, { content: [] }), true, "a fresh key primes");
  assert.equal(cacheGet("nope"), undefined, "an unknown key misses");

  assert.equal(cachePrime("rule_tool", { prompt: "first" }, { content: [] }), false, "an existing key refuses a second prime");
});

test("promotableEntries merges tiers and filters below the hit floor", () => {
  const args = (prompt) => ({ prompt });
  cacheStore("rule_tool", args("hot"), { content: [{ type: "text", text: "x" }] }, {});
  for (let index = 0; index < MIN_HITS; index++) {
    cacheLookup("rule_tool", args("hot"));
  }
  cacheStore("rule_tool", args("cold"), { content: [] }, {});

  const promoted = promotableEntries();
  assert.ok(
    promoted.some((entry) => entry.tool === "rule_tool" && JSON.stringify(entry.args) === JSON.stringify(args("hot"))),
    "the hot call earns promotion",
  );
  assert.ok(
    promoted.every((entry) => !(JSON.stringify(entry.args) === JSON.stringify(args("cold")))),
    "the cold call stays below the floor",
  );
  cacheClear();
});

test("the hook registry merges our hooks idempotently and drops them cleanly", () => {
  const launcher = { command: "rule-mcp", args: [] };

  const once = withHooks({ hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "user hook" }] }] } }, launcher);
  assert.ok(once.hooks.PreToolUse.length >= 2, "our entry joins the user's");
  assert.ok(JSON.stringify(once).includes("rule-mcp"), "our marker travels");

  const twice = withHooks(once, launcher);
  assert.equal(twice.hooks.PreToolUse.length, once.hooks.PreToolUse.length, "re-merging does not duplicate");

  const removed = withoutHooks(twice);
  assert.ok(
    removed.hooks.PreToolUse.some((entry) => entry.hooks[0].command.includes("user hook")),
    "user hooks remain",
  );
  assert.ok(
    removed.hooks.PreToolUse.every((entry) => !entry.hooks[0].command.includes("rule-mcp")),
    "our hooks go",
  );
  assert.equal(withoutHooks({ hooks: {} }).hooks, undefined, "an empty hooks container is dropped");
});

test("the command matchers catch migrations, commits and miss the rest", () => {
  assert.equal(isMigrationCommand("npx prisma migrate dev"), true, "prisma migrate matches");
  assert.equal(isMigrationCommand("pnpm exec drizzle-kit push"), true, "drizzle push matches");
  assert.equal(isMigrationCommand("pnpm run build"), false, "a plain build does not");

  assert.equal(isCommitCommand("git commit -m fix"), true, "git commit matches");
  assert.equal(isCommitCommand("git -C /x commit -m fix"), true, "git -C commit matches");
  assert.equal(isCommitCommand("git status"), false, "git status does not");
  assert.deepEqual(
    HOOK_EVENTS,
    ["PreToolUse", "PostToolUse", "SessionStart", "UserPromptSubmit", "Stop", "SessionEnd"],
    "six events: the two gates, the two directives and the two ledger writes",
  );
});

test("a settings file written before the ledger gains the two events once", () => {
  const launcher = { command: "rule-mcp" };
  const entries = hookEntries(launcher);
  const before = { hooks: { PreToolUse: entries.PreToolUse, PostToolUse: entries.PostToolUse, SessionStart: entries.SessionStart, UserPromptSubmit: entries.UserPromptSubmit } };
  const once = withHooks(before, launcher);

  assert.equal(once.hooks.Stop.length, 1, "an install written before WS4 gains the stop event");
  assert.equal(once.hooks.SessionEnd.length, 1, "and the session-end event");

  const twice = withHooks(once, launcher);

  assert.equal(twice.hooks.Stop.length, 1, "a second install does not duplicate them");

  const removed = withoutHooks(twice);

  assert.equal(removed.hooks?.Stop, undefined, "uninstall removes the event once its only entry is ours");
  assert.equal(removed.hooks?.SessionEnd, undefined);
});

test("a Windows launcher survives the shell: forward slashes, every path quoted", () => {
  // Claude Code runs hook commands through Git Bash on Windows. An unquoted
  // backslash is an escape there, so `C:\Users\me\x.js` arrives as `C:Usersmex.js`.
  const launcher = { command: String.raw`C:\Program Files\nodejs\node.exe`, args: [String.raw`C:\Users\me\rule-mcp\bin\rule-mcp.js`] };
  const command = hookEntries(launcher, "win32").PreToolUse[0].hooks[0].command;

  assert.match(command, /^"C:\/Program Files\/nodejs\/node\.exe" "C:\/Users\/me\/rule-mcp\/bin\/rule-mcp\.js" guard bash {2}# rule-mcp-guard$/);
  assert.equal(command.includes("\\"), false, "no backslash reaches the shell");
});

/** The quoting expression `main` inlined in both writers, verbatim. */
const mainRule = (part) => (/\s/.test(part) ? JSON.stringify(part) : part);

// A POSIX filename may hold a backslash, and inside double quotes the shell
// keeps it literal: on linux and darwin every word must come out as `main`
// wrote it. Only win32 rewrites.
const PARITY = [
  ["/opt/rule mcp/bin/rule-mcp", ["linux", "darwin"], '"/opt/rule mcp/bin/rule-mcp"'],
  ["/usr/local/bin/rule-mcp", ["linux", "darwin"], "/usr/local/bin/rule-mcp"],
  [String.raw`/tmp/a\b.js`, ["linux", "darwin"], String.raw`/tmp/a\b.js`],
  [String.raw`/Users/me/we\ird dir/rule-mcp.js`, ["linux", "darwin"], JSON.stringify(String.raw`/Users/me/we\ird dir/rule-mcp.js`)],
  [String.raw`C:\Program Files\nodejs\node.exe`, ["win32"], '"C:/Program Files/nodejs/node.exe"'],
  [String.raw`C:\Users\me\rule-mcp\bin\rule-mcp.js`, ["win32"], '"C:/Users/me/rule-mcp/bin/rule-mcp.js"'],
  [String.raw`/Users/me/we\ird dir/rule-mcp.js`, ["win32"], '"/Users/me/we/ird dir/rule-mcp.js"'],
  ["C:/Users/me/rule-mcp.js", ["win32"], "C:/Users/me/rule-mcp.js"],
  ["/usr/local/bin/rule-mcp", ["win32"], "/usr/local/bin/rule-mcp"],
];

for (const [word, platforms, expected] of PARITY) {
  for (const platform of platforms) {
    test(`shellWord on ${platform}: ${word}`, () => {
      assert.equal(shellWord(word, platform), expected);

      if (platform !== "win32" || !word.includes("\\")) {
        assert.equal(shellWord(word, platform), mainRule(word), "the same word main wrote");
      }
    });
  }
}

test("shellWord and shellLine pin their answers on empty input", () => {
  // No caller passes these today. The answers are pinned, not endorsed: an
  // empty word leaves a double space in the line.
  for (const platform of ["linux", "darwin", "win32"]) {
    assert.equal(shellWord("", platform), "", `${platform}: empty word`);
    assert.equal(shellLine([], platform), "", `${platform}: empty line`);
    assert.equal(shellLine(["node", "", "guard"], platform), "node  guard", `${platform}: empty word mid-line`);
  }

  assert.equal(shellLine([String.raw`C:\x\node.exe`, "guard"], "win32"), '"C:/x/node.exe" guard');
  assert.equal(shellLine([String.raw`C:\x\node.exe`, "guard"], "linux"), String.raw`C:\x\node.exe guard`);
});
