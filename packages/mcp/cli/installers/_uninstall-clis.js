/**
 * Uninstallers: per-agent removal implementations and the uninstaller map.
 * @module cli/installers/uninstall
 */

import { existsSync } from "node:fs";

import { hasGeneratedMarker } from "../../core/agents/_generated.js";
import { dirname, join } from "node:path";
import { HOME, readText, removeFile, serverName, writeText } from "./_paths.js";
import { parseJson, toJson, removeJsonServer } from "./_writers-json.js";
import { removeInstruction, removeTomlBlock } from "./_writers-text.js";
import { hostRecord } from "./hosts/_core.js";
import { removeCodexSkillConfig } from "../commands/_codex-skills.js";

/** Remove one generated file only when its content carries the generated marker. */
const marked = (file, dryRun) => {
  if (!existsSync(file) || !hasGeneratedMarker(readText(file))) {
    return null;
  }

  if (!dryRun) {
    removeFile(file);
  }

  return file;
};

/** Per-agent removal: each uninstaller touches its own agent dir only. */

const uninstallClaude = ({ dryRun }) => {
  const file = hostRecord("claude").server.file;
  const mdFile = join(HOME, ".claude", "CLAUDE.md");
  const commandFile = marked(join(HOME, ".claude", "commands", "rule.md"), dryRun);

  return [
    writeText({ file, content: removeJsonServer(readText(file)), dryRun }),
    writeText({ file: mdFile, content: removeInstruction(readText(mdFile)), dryRun }),
    commandFile,
  ].filter(Boolean);
};

const uninstallCodex = ({ dryRun }) => {
  const file = hostRecord("codex").server.file;
  const mdFile = join(HOME, ".codex", "AGENTS.md");

  return [
    writeText({ file, content: removeTomlBlock(removeCodexSkillConfig(readText(file)), `mcp_servers.${serverName}`), dryRun }),
    writeText({ file: mdFile, content: removeInstruction(readText(mdFile)), dryRun }),
  ];
};

/** Remove Cursor entries only. */

const uninstallCursor = ({ dryRun }) => {
  const cursorGlobal = hostRecord("cursor").server.file;
  const rulesFile = hostRecord("cursor").levels.L1.path;
  const commandFile = marked(join(process.cwd(), ".cursor", "commands", "rule.md"), dryRun);

  return [
    writeText({ file: cursorGlobal, content: removeJsonServer(readText(cursorGlobal)), dryRun }),
    // The installer appends the instruction block here; leaving it behind left a
    // rules file telling the agent about a server that is gone.
    writeText({ file: rulesFile, content: removeInstruction(readText(rulesFile)), dryRun }),
    commandFile,
  ].filter(Boolean);
};

/** Remove Copilot entries only. */

const uninstallCopilot = ({ dryRun }) => {
  const mcpFile = hostRecord("copilot").server.file;
  const hostsFile = hostRecord("copilot").legacy[0];
  const agentFile = marked(join(HOME, ".copilot", "agents", "rule-mcp.agent.md"), dryRun);

  if (!dryRun && existsSync(mcpFile)) {
    writeText({ file: mcpFile, content: removeJsonServer(readText(mcpFile)), dryRun });
  }

  if (!dryRun && existsSync(hostsFile)) {
    const current = readText(hostsFile);
    const json = parseJson(current);
    delete json[`copilot-mcp-${serverName}`];
    writeText({ file: hostsFile, content: toJson(json), dryRun });
  }

  return [hostsFile, agentFile].filter(Boolean);
};

/** Remove Gemini entries only. */

const uninstallGemini = ({ dryRun }) => {
  const file = hostRecord("gemini").server.file;
  const mdFile = join(HOME, ".gemini", "GEMINI.md");
  const commandFile = marked(join(HOME, ".gemini", "commands", "rule.toml"), dryRun);

  return [
    writeText({ file, content: removeJsonServer(readText(file)), dryRun }),
    writeText({ file: mdFile, content: removeInstruction(readText(mdFile)), dryRun }),
    commandFile,
  ].filter(Boolean);
};

/** Remove Pi entries only. */

const uninstallPi = ({ dryRun }) => {
  const file = hostRecord("pi").server.file;
  const piDir = dirname(file);
  const generated = [
    marked(join(piDir, "prompts", "rule.md"), dryRun),
    marked(join(piDir, "extensions", "rule-mcp-help.js"), dryRun),
    marked(join(piDir, "extensions", "rule-mcp-resume.js"), dryRun),
    marked(join(piDir, "extensions", "rule-mcp-guard.js"), dryRun),
  ];

  return [writeText({ file, content: removeJsonServer(readText(file)), dryRun }), ...generated].filter(Boolean);
};

export { uninstallClaude, uninstallCodex, uninstallCursor, uninstallCopilot, uninstallGemini, uninstallPi };
