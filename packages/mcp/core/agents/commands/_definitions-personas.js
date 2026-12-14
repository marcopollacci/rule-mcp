/**
 * @module core/agents/commands/definitions-personas
 *
 * The persona commands, split out so the definitions file stays inside the 150-line
 * cap: the switch, the trio, the sidecar and the team member.
 */

import { allAgents } from "../../../cli/installers/_catalog.js";
import { activeRoles } from "../../review/roles/index.js";
import { PERSONA_DISPATCH_NAME } from "../../../prompts/_registry.js";
import { personaImpersonationBody, personaPlanningBody } from "./_personas.js";
import { sidecarBody } from "./_bodies-sidecar.js";
import { leadBody } from "./_bodies-lead.js";
import { teamBody } from "./_bodies-team.js";
import { LEAD_COMMAND, PLANNING_COMMAND, SIDECAR_COMMAND, TEAM_COMMAND } from "./_names.js";

/**
 * The definition of one persona command, or null for any other name.
 *
 * @param {string} name
 * @returns {{ name: string, description: string, argumentHint: string, body: string }|null}
 */
export function personaCommands(name) {
  if (name === PERSONA_DISPATCH_NAME) {
    return {
      name,
      description: "Impersonate a persona for the rest of the session",
      argumentHint: "<persona|none>",
      body: personaImpersonationBody(),
    };
  }

  if (name === PLANNING_COMMAND) {
    return {
      name,
      description: "Run the persona trio on one persona: audit, then review, then plan",
      argumentHint: "<persona> [prompt]",
      body: personaPlanningBody(activeRoles().map(({ id, role }) => ({ id, role }))),
    };
  }

  if (name === SIDECAR_COMMAND) {
    return {
      name,
      description: "Impersonate a persona as a sidecar: analyze, test and judge, and write nothing",
      argumentHint: "<persona>",
      body: sidecarBody({ personas: activeRoles().map(({ id }) => id), hosts: allAgents }),
    };
  }

  const personas = activeRoles().map(({ id }) => id);

  if (name === LEAD_COMMAND) {
    return {
      name,
      description: "Impersonate a persona, interview for a team, and lead it over the intercom paradigm",
      argumentHint: "<persona>",
      body: leadBody({ personas }),
    };
  }

  if (name === TEAM_COMMAND) {
    return {
      name,
      description: "Impersonate a persona and work as one team member over the intercom paradigm",
      argumentHint: "<persona>",
      body: teamBody({ personas }),
    };
  }

  return null;
}
