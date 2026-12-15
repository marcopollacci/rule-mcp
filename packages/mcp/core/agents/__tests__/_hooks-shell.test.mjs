/** The shell quoting arm of the hook commands: Windows paths and POSIX parity. */
import { strict as assert } from "node:assert";
import { test } from "node:test";

const { hookEntries } = await import("../_hooks.js");
const { shellLine, shellWord } = await import("../_hook-commands.js");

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
