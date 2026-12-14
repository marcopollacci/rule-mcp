/** @module cli/commands/team-setup-screen - review the team's choices and show its join instructions */

/** Review roles, hosts and writable scope without exposing unbound native identity fields. */
export function previewTeamSetup({ selection }, out) {
  out(`Repository: ${selection.repository}`);
  out(`Team: ${selection.teamId}`);
  out(`Lead: ${selection.lead.host}`);

  for (const member of selection.members) {
    const prefixes = selection.roles[member.role];
    const scope = prefixes.includes(".") ? "entire repository" : prefixes.join(", ");

    out(`${member.name}: ${member.role} on ${member.host}; ${member.isolation}; writable scope: ${scope}`);
  }
}

/** Each bootstrap is an instruction for the selected harness, not a request for user-supplied ids. */
export function showTeamSetup(result, out) {
  out(`Team ${result.record.id}; lead ${result.record.lead.host} (${result.record.lead.sessionId ? "joined" : "waiting to join"})`);
  out(`Lead: ${result.leadBootstrap}`);

  for (const bootstrap of result.bootstraps) {
    out(`${bootstrap.member}: ${bootstrap.text}`);
  }
}
