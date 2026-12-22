/** @module test/cli/team-setup-paths - reuse, worktree isolation and refusals of the interactive setup */
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-team-cli-paths-"));
const saved = { RULE_MCP_HOME: process.env.RULE_MCP_HOME, RULE_MCP_STATE_DIR: process.env.RULE_MCP_STATE_DIR };

process.env.RULE_MCP_HOME = home;
delete process.env.RULE_MCP_STATE_DIR;

const { teamSetupCommand } = await import("../_team-setup.js");
const { readTeam } = await import("../../../core/team/index.js");

after(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  rmSync(home, { recursive: true, force: true });
});

/** A project directory of its own. */
function project(name) {
  const root = join(home, name);

  mkdirSync(root, { recursive: true });

  return root;
}

/** Run the setup with scripted answers and return its exit code and output. */
async function run(options, { selects = [], texts = [], confirms = [] } = {}) {
  const lines = [];
  const prompts = {
    select: async () => selects.shift(),
    text: async () => texts.shift(),
    confirm: async () => confirms.shift(),
    isCancel: () => false,
  };
  const code = await teamSetupCommand({ interactive: true, prompts, out: (line) => lines.push(line), ...options });

  return { code, output: lines.join("\n") };
}

const ONE_MEMBER = { selects: ["claude", "architect", "claude", "shared"], texts: ["worker"], confirms: [false, false, true] };
const copyOf = (answers) => structuredClone(answers);

test("a missing project directory is refused with its path", async () => {
  const { code, output } = await run({ projectDir: join(home, "absent") });

  assert.equal(code, 1);
  assert.match(output, /absent/u);
});

test("an existing team can be picked from the list, or left alone for a new one", async () => {
  const projectDir = project("reuse");

  assert.equal((await run({ projectDir, teamId: "first" }, copyOf(ONE_MEMBER))).code, 0);

  const reused = await run({ projectDir }, { selects: ["reuse:first"] });

  assert.equal(reused.code, 0);
  assert.match(reused.output, /Team first; lead claude \(waiting to join\)/u);

  const created = await run({ projectDir }, { selects: ["new", "claude"], confirms: [true, true] });

  assert.equal(created.code, 0);
  assert.match(created.output, /worker: architect on claude; shared; writable scope: entire repository/u, "the saved roster supplies the members");
});

test("a saved roster can be declined and the members asked again", async () => {
  const projectDir = project("again");

  assert.equal((await run({ projectDir, teamId: "one" }, copyOf(ONE_MEMBER))).code, 0);

  const answers = copyOf(ONE_MEMBER);
  answers.texts = ["second"];
  answers.confirms = [false, ...answers.confirms];

  assert.equal((await run({ projectDir, teamId: "two" }, answers)).code, 0);
  assert.equal(readTeam(projectDir, "two").members[0].name, "second");
});

test("worktree isolation asks for the directory and binds the member to it", async () => {
  const projectDir = project("tree");
  const worktree = project("tree-worker");
  const answers = { selects: ["codex", "architect", "codex", "worktree"], texts: ["worker", worktree, "src/, docs/"], confirms: [true, false, true] };
  const { code, output } = await run({ projectDir, teamId: "tree" }, answers);

  assert.equal(code, 0);
  assert.match(output, /writable scope: src\/, docs\//u);
  assert.equal(readTeam(projectDir, "tree").members[0].worktree, worktree);
});

test("shared isolation for a host without a write gate is refused before anything is saved", async () => {
  for (const host of ["codex", "opencode", "pi"]) {
    const projectDir = project(`refused-${host}`);
    const answers = copyOf(ONE_MEMBER);
    answers.selects = ["claude", "architect", host, "shared"];
    const { code, output } = await run({ projectDir, teamId: "refused" }, answers);

    assert.equal(code, 1, host);
    assert.match(output, /asks for shared isolation/u, host);
    assert.equal(existsSync(join(projectDir, ".context", "team.json")), false, host);
  }
});

test("a prompt that returns nothing cancels, and a prompt that breaks is not hidden", async () => {
  const projectDir = project("broken");
  const failing = {
    select: async () => {
      throw new Error("terminal lost");
    },
    isCancel: () => false,
  };

  assert.match((await run({ projectDir, teamId: "none" })).output, /canceled; nothing was saved/u);
  await assert.rejects(teamSetupCommand({ projectDir, teamId: "none", interactive: true, prompts: failing, out: () => {} }), /terminal lost/u);
});

test("a roster that is not JSON is reported, not overwritten", async () => {
  const projectDir = project("corrupt");

  mkdirSync(join(projectDir, ".context"));
  writeFileSync(join(projectDir, ".context", "team.json"), "{");
  const { code, output } = await run({ projectDir, teamId: "corrupt" });

  assert.equal(code, 1);
  assert.match(output, /Cannot read .*team\.json/u);
});
