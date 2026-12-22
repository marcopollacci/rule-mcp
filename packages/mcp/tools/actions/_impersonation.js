/**
 * @module tools/impersonation
 *
 * `rule_tool_impersonation` - keep a review persona's audit/review/plan trio in
 * sync (personas C.2). Formerly `rule_tool_plan_docs`.
 *
 * `rule_tool_plan` hands the agent the operation; this tool does the part of it
 * that is bookkeeping rather than judgment. The agent reports what it found and
 * gets back three documents whose headers, tables, checklist and statuses are
 * already correct, so the only thing left to write is the content.
 *
 * @see module:core/review/docs - the merge rules and the file formats
 */

import { z } from "zod/v4";

import { STE100_WRITING_LINE } from "../../core/directive/_ste100.js";
import { allRoles, roleById } from "../../core/review/roles/index.js";
import { loadRoleOverlays } from "../../core/review/_overlays.js";
import { syncRoleDocs } from "../../core/review/docs/index.js";
import { PERSONA_NONE, setSessionPersona } from "../../core/directive/_session-persona.js";
import { registerTool } from "../router/index.js";

const FindingSchema = z.object({
  id: z.string().describe("Finding id"),
  severity: z.string().optional().describe("critical|high|medium|low|info"),
  summary: z.string().optional().describe("What is wrong; short and actionable (STE100~80)"),
  evidence: z.string().optional().describe("Audit pointer"),
  steps: z.array(z.string()).optional().describe("Sub-steps for the plan checklist, one action each"),
});

const ImpersonationSchema = z.object({
  role: z.string().describe("Role id"),
  findings: z.array(FindingSchema).optional().describe("What this run found. Anything omitted counts as closed - unless a scope is set."),
  scope: z.string().optional().describe("The binding scope of a scoped run: findings outside it stay untouched instead of resolving."),
  session: z.boolean().optional().describe("Set the persona for the rest of the session and stop there, without touching the documents. role=none clears it."),
  mode: z.enum(["persona", "sidecar"]).optional().default("persona").describe("The session operating mode; /rule-sidecar selects sidecar."),
  projectDir: z.string().optional(),
  sessionId: z.string().optional().describe("The host's session id. Required with session=true: the persona record is always per session."),
});

/** Register the rule_tool_impersonation tool. */
export function registerImpersonationTool() {
  registerTool({
    name: "rule_tool_impersonation",
    entry: "action",
    description: "Create or refresh the audit/review/plan documents for a review persona run (impersonation bookkeeping).",
    zodSchema: ImpersonationSchema,
    advertise: ["role", "findings"],
    handler: async (arguments_) => {
      // One lookup for both branches: an unknown id is refused before anything
      // is written. The session branch validates the id like every other branch,
      // so a host that sends `help` as an ordinary argument records no persona.
      const { roles: overlays } = loadRoleOverlays({ projectDir: arguments_.projectDir });
      const clearing = arguments_.role === PERSONA_NONE;
      const role = clearing ? undefined : roleById(arguments_.role, overlays);

      if (!clearing && !role) {
        const known = allRoles(overlays)
          .map((entry) => `${entry.id} (${entry.status})`)
          .join(", ");

        return {
          isError: true,
          content: [{ type: "text", text: `Unknown role "${arguments_.role}". Available: ${known}.` }],
        };
      }

      // `session` is the whole persona switch: the directives read this record
      // on every prompt, the documents stay untouched, and `none` clears it.
      if (arguments_.session === true) {
        if (typeof arguments_.sessionId !== "string" || arguments_.sessionId.trim() === "") {
          return { isError: true, content: [{ type: "text", text: "session=true requires sessionId; the persona record is always per session." }] };
        }

        const { persona, key } = setSessionPersona(clearing ? PERSONA_NONE : role.id, arguments_.projectDir ?? process.cwd(), arguments_.sessionId, { mode: arguments_.mode });
        const answer = persona
          ? `This session runs as ${persona} (record key: ${key}). Every prompt carries it until \`/rule-persona none\`.`
          : `Session persona cleared (record key: ${key}). Every prompt runs without one.`;

        return { content: [{ type: "text", text: answer }] };
      }

      const result = syncRoleDocs({
        role: role.id,
        findings: arguments_.findings ?? [],
        projectDir: arguments_.projectDir ?? ".",
        version: role.version ?? 1,
        scope: arguments_.scope,
      });

      const lines = [
        `# Trio for ${role.id}`,
        "",
        ...(arguments_.scope ? [`- scope: ${arguments_.scope} (findings outside it left untouched)`] : []),
        `- open: ${result.counts.open}`,
        `- resolved this run: ${result.counts.resolved}`,
        `- pruned: ${result.counts.pruned}`,
        "",
        "## Written",
        "",
        ...result.written.map((path) => `- ${path}`),
        ...(result.deleted.length > 0 ? ["", "## Deleted", "", ...result.deleted.map((path) => `- ${path}`)] : []),
        "",
        "The headers, tables, plan checklist and statuses are done. Steps are uncapped: pass as many findings",
        "as the run earned, with `steps` sub-actions on any finding that hides more than one. Fill the evidence in the audit, the wording of each",
        "finding in the review, and what each step takes in the plan.",
        STE100_WRITING_LINE,
      ];

      return { content: [{ type: "text", text: lines.join("\n") }] };
    },
  });
}
