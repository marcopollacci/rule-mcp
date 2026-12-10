/** @module core/agents/commands/definitions */

import { listPrompts } from "@mcp/prompts/index.js";
import { promptHelp } from "@mcp/prompts/index.js";
import { buildHelpMessage, helpHeading } from "@mcp/prompts/_help.js";
import { areaIds, AREA_DISPATCH_NAME, skillAreas } from "@mcp/prompts/_areas.js";
import { ROUTER, generalCheckBody, generalFixBody } from "./_bodies.js";
import { areaBody, areaDispatchBody } from "./_bodies-area.js";
import { ADR_BODY, COMPRESS_BODY, EXPORT_BODY, GIT_BODY, HANDOFF_BODY, HANDON_BODY, INIT_BODY, KEEP_BODY, STATS_BODY, USAGE_BODY } from "./_bodies-session.js";
import { commandNames, CHECK_COMMAND, FIX_COMMAND, NEXT_COMMAND, PLANNING_COMMAND, SIDECAR_COMMAND, STATE_COMMAND, TEAM_COMMAND } from "./_names.js";
import { generalCommand } from "./_general-commands.js";
import { personaBody, personaTarget } from "./_personas.js";
import { personaCommands } from "./_definitions-personas.js";

/**
 * Full definition for a single command: name, description, argument hint, body.
 *
 * @param {string} name
 * @returns {{ name: string, description: string, argumentHint: string, body: string }}
 */
export function commandDefinition(name) {
  const general = generalCommand(name);

  if (general) {
    return general;
  }

  if (name === AREA_DISPATCH_NAME) {
    const areas = areaIds().map((area) => {
      const entry = skillAreas().get(area);

      return { area, hub: entry?.hub ?? `rule-${area}`, members: [...(entry?.members ?? [])] };
    });

    return {
      name,
      description: `Route a request to one area: ${areaIds().join(", ")}`,
      argumentHint: "<area> <request>",
      body: areaDispatchBody(areas),
    };
  }

  const personaCommand = personaCommands(name);

  if (personaCommand) {
    return personaCommand;
  }

  const prompt = listPrompts().find((p) => p.name === name);

  if (!prompt) {
    throw new Error(`Unknown command: ${name}`);
  }

  const primary = prompt.arguments?.[0];
  const argumentHint = primary ? (primary.required ? `<${primary.name}>` : `[${primary.name}]`) : "<request>";
  const persona = personaTarget(name);
  const sessionBodies = {
    "rule-handoff": HANDOFF_BODY,
    "rule-handon": HANDON_BODY,
    "rule-compress": COMPRESS_BODY,
    "rule-stats": STATS_BODY,
    "rule-adr": ADR_BODY,
    "rule-export": EXPORT_BODY,
    "rule-keep": KEEP_BODY,
    "rule-usage": USAGE_BODY,
    "rule-init": INIT_BODY,
    "rule-git": GIT_BODY,
  };
  const area = name.startsWith("rule-area-") ? null : null;
  const body = persona ? personaBody(persona) : (sessionBodies[name] ?? areaBody(prompt.description));

  return { name, description: prompt.description, argumentHint, body };
}

/**
 * Every command definition, in canonical order.
 *
 * @returns {Array<{ name: string, description: string, argumentHint: string, body: string }>}
 */
export function listAgentCommands() {
  return commandNames().map((name) => commandDefinition(name));
}

/** One persona argument, which every persona command spells the same way. */
const personaArgument = (extra) => ({ name: "persona", description: `A role id, or none to run without one.${extra ? ` ${extra}` : ""}`, required: true });

/**
 * The arguments of the commands that are not MCP prompts, so their help block is
 * built here instead of from a prompt definition (ADR 098). A command whose
 * argument is missing from this table prints a usage line with no argument, which
 * is worse than no help at all.
 */
const GENERAL_HELP_ARGUMENTS = {
  [PLANNING_COMMAND]: [
    personaArgument("The trio runs as this role, and its lenses and evidence skills decide the run."),
    { name: "prompt", description: "Optional: the text this run is bound to. Default: the whole project.", required: false },
  ],
  [SIDECAR_COMMAND]: [personaArgument("It analyzes, tests and judges; it writes nothing.")],
  [TEAM_COMMAND]: [personaArgument("It joins the team as this role and works one item at a time.")],
  [CHECK_COMMAND]: {
    name: "target",
    description: "Paths or files to check. Default: the current git diff, then the whole project.",
    required: false,
  },
  [FIX_COMMAND]: {
    name: "target",
    description: "Paths or files to fix. Default: the files the current git diff touches, then the whole project.",
    required: false,
  },
  [STATE_COMMAND]: {
    name: "focus",
    description: "Optional: what to look at first. Default: the whole screen.",
    required: false,
  },
  [NEXT_COMMAND]: {
    name: "want",
    description: "A plan slug, a step id such as WS1-T1, a phase such as fase 4, or nothing for the plan a resumed session should take.",
    required: false,
  },
};

/**
 * The usage block `/rule-* help` prints for one command.
 *
 * One text per command, whichever surface asks: the MCP prompt path, the CLI
 * help command, and the generated Pi extension and opencode plugin all read it
 * from here.
 *
 * @param {string} name
 * @returns {string}
 */
export function commandHelp(name) {
  const fromPrompt = promptHelp(name);

  if (fromPrompt !== undefined) {
    return fromPrompt;
  }

  const command = commandDefinition(name);
  const declared = GENERAL_HELP_ARGUMENTS[name];
  const block = buildHelpMessage(name, { description: command.description, arguments: declared ? [declared].flat() : [] }, []);

  return `${helpHeading(name)}\n\n${block}`;
}
