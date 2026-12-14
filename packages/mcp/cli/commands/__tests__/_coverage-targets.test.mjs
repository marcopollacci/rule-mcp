/** Coverage and target resolution: Codex, Copilot and per-agent selection details. */
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { test } from "node:test";

import { ctx, resolveCommandTargets } from "./_targets.fixture.mjs";

test("Codex writes native command skills without targeting the shared catalog", () => {
  const written = resolveCommandTargets({ agent: "codex", ...ctx() });

  assert.equal(written.length, 1, "one directory is written");
  assert.equal(written[0].format, "skill", "commands are native skills");
  assert.equal(written[0].dir, join("/home/u", ".codex", "skills", "rule-commands"), "command skills have a dedicated Codex directory");
  assert.equal(written[0].legacy, false, "and it is the current target");

  const removed = resolveCommandTargets({ agent: "codex", includeLegacy: true, ...ctx() });

  assert.deepEqual(
    removed.filter((t) => t.legacy).map((t) => t.dir),
    [join("/home/u", ".agents", "skills"), join("/home/u", ".codex", "prompts")],
    "deprecated shared command copies and Codex prompts are swept; shared catalog owns its files",
  );
});

test("Copilot CLI writes personal skills under ~/.copilot/skills", () => {
  const targets = resolveCommandTargets({ agent: "copilot", ...ctx() });

  assert.equal(targets.length, 1);
  assert.equal(targets[0].format, "skill");
  assert.deepEqual(
    targets.map((t) => t.dir),
    [join("/home/u", ".copilot", "skills")],
    "Copilot skills are <name>/SKILL.md with a bare name, invoked as /<name>",
  );
});

test("a comma-separated agent list resolves every named agent", () => {
  // The wizard passes the selected agents joined by commas, so a multi-agent
  // install must not resolve to zero targets and silently write no commands.
  const targets = resolveCommandTargets({ agent: "claude,pi", ...ctx() });
  const agents = [...new Set(targets.map((t) => t.agent))].sort();

  assert.deepEqual(agents, ["claude", "pi"], "both named agents are resolved");
  assert.ok(targets.map((t) => t.dir).includes(join("/home/u", ".claude", "commands")), "claude keeps its user commands dir");
  assert.ok(targets.map((t) => t.dir).includes(join("/home/u", ".pi", "agent", "prompts")), "pi keeps its prompt templates dir");
});

test("detectedOnly resolves nothing for agents that are not installed", () => {
  const none = resolveCommandTargets({ detectedOnly: true, ...ctx() });

  assert.deepEqual(none, [], "an empty machine has no command targets");

  const claudeOnly = resolveCommandTargets({
    detectedOnly: true,
    ...ctx({ present: [join("/home/u", ".claude")] }),
  });

  assert.deepEqual([...new Set(claudeOnly.map((t) => t.agent))], ["claude"], "only the detected agent is targeted");
});
