/**
 * @module test/session-identity
 *
 * WS3 of the intercom adapters plan: the persona record is keyed by the session
 * the host names and never by the project. A session without an id reads no
 * persona, so two chats in one folder cannot share or overwrite one.
 */

import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-identity-"));
const previous = process.env.RULE_MCP_HOME;

process.env.RULE_MCP_HOME = home;

const { PERSONA_NONE, personaDirectiveLine, promptDirective, readSessionPersona, sessionDirective, setSessionPersona } = await import("../directive/index.js");

after(() => {
  if (previous === undefined) {
    delete process.env.RULE_MCP_HOME;
  } else {
    process.env.RULE_MCP_HOME = previous;
  }

  rmSync(home, { recursive: true, force: true });
});

test("two sessions in one project hold two personas, and each directive carries its own", () => {
  const project = join(home, "shared");

  setSessionPersona("security", project, "sess-a");
  setSessionPersona("frontend", project, "sess-b");

  assert.equal(readSessionPersona(project, "sess-a"), "security");
  assert.equal(readSessionPersona(project, "sess-b"), "frontend");
  assert.equal(readSessionPersona(project), "", "a caller with no session id does not inherit either one");
  assert.ok(sessionDirective(project, "sess-a").includes(personaDirectiveLine("security")));
  assert.ok(sessionDirective(project, "sess-b").includes(personaDirectiveLine("frontend")));
  assert.match(promptDirective(project, "sess-b"), /persona frontend/u);
});

test("a project-level record never reaches a session", async () => {
  const { projectKey } = await import("rule-mcp-shared");
  const { mkdirSync, writeFileSync } = await import("node:fs");
  const project = join(home, "fallback");
  const file = join(home, "state", "persona", `${projectKey(project)}.json`);

  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, JSON.stringify({ role: "data" }), "utf8");

  assert.equal(readSessionPersona(project, "sess-c"), "", "a project record is not a session persona");

  setSessionPersona("docs", project, "sess-c");
  assert.equal(readSessionPersona(project, "sess-c"), "docs");
  assert.deepEqual(setSessionPersona(PERSONA_NONE, project, "sess-c"), { persona: "", key: "session" });
  assert.equal(readSessionPersona(project, "sess-c"), "", "clearing a session does not fall back to a project record");
});

test("the hook payload supplies the session id and the project directory", async () => {
  const { inject } = await import("../../cli/guard/_inject.js");
  const project = join(home, "payload");
  const isCopilot = { sessionId: "sess-d", cwd: project };

  setSessionPersona("qa", project, "sess-d");

  const snake = inject("prompt-submit", { session_id: "sess-d", cwd: project });
  const camel = inject("prompt-submit", isCopilot);

  assert.match(snake.hookSpecificOutput.additionalContext, /persona qa/u, "Claude and Codex send session_id");
  assert.match(camel.hookSpecificOutput.additionalContext, /persona qa/u, "Copilot sends sessionId");
  assert.doesNotMatch(inject("prompt-submit", { cwd: project }).hookSpecificOutput.additionalContext, /persona qa/u, "no session id reads no persona");
});

test("the tool writes and clears the session persona", async () => {
  const { clearTools, callTool } = await import("../../tools/router/index.js");
  const { registerImpersonationTool } = await import("../../tools/actions/_impersonation.js");

  clearTools();
  registerImpersonationTool();

  const project = join(home, "tool");
  const missing = await callTool("rule_tool_impersonation", { role: "security", session: true, projectDir: project });
  assert.equal(missing.isError, true, "a session switch without a session id is refused");
  assert.equal(readSessionPersona(project), "", "and writes no project record");

  const scoped = (await callTool("rule_tool_impersonation", { role: "qa", session: true, projectDir: project, sessionId: "sess-tool" })).content[0].text;
  assert.match(scoped, /record key: session/u, "a session id keys the record per session");
  assert.equal(readSessionPersona(project, "sess-tool"), "qa");
  assert.equal(readSessionPersona(project), "", "and no session-less caller reads it");

  const cleared = (await callTool("rule_tool_impersonation", { role: "none", session: true, projectDir: project, sessionId: "sess-tool" })).content[0].text;
  assert.match(cleared, /cleared/u, "and reports the clear");
  assert.equal(readSessionPersona(project, "sess-tool"), "", "the session persona is gone");
});

test("an unknown role is refused and writes nothing", async () => {
  const { callTool } = await import("../../tools/router/index.js");
  const project = join(home, "unknown");

  const answer = await callTool("rule_tool_impersonation", { role: "no-such-role", session: false, projectDir: project });

  assert.match(answer.content[0].text, /Unknown role/u, "the tool names the mistake");
  assert.equal(readSessionPersona(project), "", "and the session has no persona");
});

test("an unknown role is refused in session mode too", async () => {
  // `/rule-persona help` on a host that cannot answer help itself reaches the
  // model as an ordinary argument. The command body asks for the persona list,
  // and the tool has to enforce it: writing "help" as a persona made the
  // session run as a role that does not exist.
  const { callTool } = await import("../../tools/router/index.js");
  const project = join(home, "unknown-session");

  const answer = await callTool("rule_tool_impersonation", { role: "help", session: true, projectDir: project });

  assert.equal(answer.isError, true, "the tool refuses the write");
  assert.match(answer.content[0].text, /Unknown role "help"/u, "the tool names the mistake");
  assert.match(answer.content[0].text, /Available: .*security/u, "and lists the roles it knows");
  assert.equal(readSessionPersona(project, "unknown-session"), "", "and the session has no persona");
});

test("a record written as none, or with no role, reads as no persona", async () => {
  const { projectKey } = await import("rule-mcp-shared");
  const { mkdirSync, rmSync, writeFileSync } = await import("node:fs");
  const project = join(home, "shape");
  const file = join(home, "state", "persona", `${projectKey(project)}-s-sess-shape.json`);

  mkdirSync(join(file, ".."), { recursive: true });

  for (const record of [{ role: "none" }, { at: 1 }, { role: 42 }]) {
    rmSync(file, { force: true });
    writeFileSync(file, JSON.stringify(record), "utf8");

    assert.equal(readSessionPersona(project, "sess-shape"), "", `${JSON.stringify(record)} is no persona`);
  }

  const oldProjectFile = join(home, "state", "persona", `${projectKey(project)}.json`);

  writeFileSync(oldProjectFile, JSON.stringify({ role: "team-lead" }), "utf8");
  assert.equal(readSessionPersona(project, "sess-shape"), "", "a legacy project record never reaches a session");
  assert.equal(readSessionPersona(project), "", "and no session-less caller reads it either");
});
