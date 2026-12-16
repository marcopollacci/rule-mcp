/** @module tools/skill/check-tool */

import { z } from "zod/v4";
import { registerTool, readSkill, getSkillNames } from "../router/index.js";
import { checkCodeGuarded, checkProjectGuarded, checkSemantic } from "../../core/guardrails/index.js";
import { projectVersions } from "../../core/detector/_versions.js";
import { renderProject } from "./_project-report.js";
import { renderSemantic } from "./_semantic-report.js";

/** Register the rule_tool_check tool for running guardrail checks on code. */
export function registerCheckTool() {
  const CheckSchema = z.object({
    skill: z.string().describe("Target rule-mcp skill name"),
    code: z.string().optional().describe("Code to validate against guardrails (omit with mode=project)"),
    framework: z.string().optional().describe("Framework (react, vue, svelte, angular, solid, astro, vanilla)"),
    fileName: z.string().optional().describe("File name for naming convention checks"),
    isComponent: z.boolean().optional().describe("Whether this is a component file"),
    mode: z.string().optional().describe("Check mode: 'scaffold' for project config files, 'project' for the graph guardrails, 'semantic' for the advisory decision-model rule"),
    allowedDependencies: z.array(z.string()).optional().describe("Manifest-derived package names allowed in imports"),
    projectDir: z.string().optional().describe("Project root for mode=project, and where the runtime versions are read (default: cwd)"),
    diagnostics: z.boolean().optional().describe("Run the optional type-checker check in mode=project"),
  });
  registerTool({
    name: "rule_tool_check",
    entry: "action",
    description:
      "Verify code with deterministic guardrail checks, like a lint pass, for any rule-mcp skill. Project mode checks graph rules; semantic mode offers an advisory decision-model check. Re-check until allPass: true.",
    zodSchema: CheckSchema,
    handler: async (arguments_) => {
      const { skill, code, fileName, isComponent, framework, mode, allowedDependencies, projectDir = "." } = arguments_;

      if (mode === "project") {
        const project = await checkProjectGuarded(projectDir, { skill, diagnostics: arguments_.diagnostics === true });

        return { isError: !project.allPass, content: [{ type: "text", text: renderProject(project) }], _meta: { ruleProjectGuardrails: project } };
      }

      if (mode === "semantic") {
        if (typeof code !== "string") {
          return { isError: true, content: [{ type: "text", text: "rule_tool_check mode=semantic needs `code`." }] };
        }

        const semantic = await checkSemantic(code, { skill });

        return { isError: false, content: [{ type: "text", text: renderSemantic(semantic) }], _meta: { ruleSemanticGuardrails: semantic } };
      }

      if (typeof code !== "string") {
        return { isError: true, content: [{ type: "text", text: "rule_tool_check needs `code`, or `mode=project` to check the project graph." }] };
      }

      if (!readSkill(skill)) {
        return {
          isError: true,
          content: [{ type: "text", text: "Unknown skill: " + skill + ". Available: " + getSkillNames().join(", ") }],
        };
      }

      const result = await checkCodeGuarded(skill, code, {
        fileName,
        isComponent,
        framework,
        mode,
        previousPassed: [],
        allowedDependencies,
        versions: projectVersions({ projectDir, fileName }),
      });
      const lines = ["# Guardrail check: " + skill, ""];
      // Summary line
      const summaryParts = [];

      if (result.failCount > 0) {
        summaryParts.push("❌ " + result.failCount + " FAILING");
      }

      if (result.passCount > 0) {
        summaryParts.push("✅ " + result.passCount + " passing");
      }

      if (result.skippedCount > 0) {
        summaryParts.push("⏩ " + result.skippedCount + " skipped (from previous)");
      }

      lines.push("**" + summaryParts.join(", ") + "** (" + result.total + " total)", "");
      // Show NEW failures only (failures from current code, not skipped ones)
      if (result.failed.length > 0) {
        for (const f of result.failed) {
          lines.push("## ❌ " + f.id + ": " + f.label);

          if (f.failCount > 0) {
            lines.push("- Violations: " + f.failCount);
          }

          if (f.detail.length > 0) {
            lines.push("- Details: `" + f.detail.join("`, `") + "`");
          }

          lines.push("- Fix: " + f.suggestion, "");
        }
      } else if (result.allPass) {
        lines.push("✅ All " + result.total + " guardrails pass. Code is fully rule-mcp-compliant.");
      }
      // Show skipped count if any
      if (result.skippedCount > 0) {
        lines.push("### Skipped (previously passed)", "");

        for (const s of result.skipped) {
          lines.push("- ✅ " + s.id + ": " + s.label);
        }

        lines.push("");
      }
      // Re-check hint: emit the passing set so the model can use it on next iteration
      const newPassed = result.previousPassed || [];

      if (!result.allPass) {
        lines.push(
          "---",
          "❌ " + result.failCount + " guardrails FAIL. Fix and re-check.",
          "",
          "Re-check with the same code after fixing failures. Run: rule_tool_check with same skill + updated code.",
          "",
          "Currently passing guardrails (for reference):",
          "```",
        );
        lines.push(newPassed.join(", "), "```");
      }

      return {
        isError: !result.allPass,
        content: [{ type: "text", text: lines.join("\n") }],
        _meta: { ruleGuardrails: result },
      };
    },
  });
}
