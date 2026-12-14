/**
 * @module cli/guard/perimeter
 *
 * The perimeter decision, taken inside the subcommand that already runs before a
 * write (WS3-T2 of the intercom team plan). No second process starts.
 *
 * A session that belongs to no team, or a payload without a file, answers the
 * pass-through: the check costs one directory read and changes nothing for a
 * repository that runs no team.
 */

import { isCommitCommand } from "../../core/agents/_hook-commands.js";
import { checkoutRoot } from "../../core/session/_repository-root.js";
import { perimeterVerdict, teamOfSession } from "../../core/team/index.js";
import { isAbsolute, join, resolve } from "node:path";

import { filePathsOf } from "./_payload.js";
import { ask } from "./_verdict.js";

/**
 * The confirmation one write needs, or null when the perimeter allows it.
 *
 * Null rather than an empty answer on purpose: the caller composes this with the
 * structural gate, and two modules that each spell "allow" as their own empty
 * object would compare unequal.
 *
 * @param {object} [payload] the hook payload
 * @returns {object|null}
 */
export function perimeterAsk(payload = {}) {
  const cwd = typeof payload.cwd === "string" ? payload.cwd : "";
  const files = filePathsOf(payload);

  if (cwd === "" || files.length === 0) {
    return null;
  }

  // Prefixes are relative to the checkout that writes the file, which a `cd`
  // does not move; the team itself is found through the repository.
  const root = checkoutRoot(cwd) ?? resolve(cwd);
  const found = teamOfSession(root, payload.session_id ?? payload.sessionId);

  // A patch names several files, so every one of them has to stay inside the
  // prefixes: the first that does not is the one worth asking about. A payload
  // names them relative to the session's directory, so they are resolved
  // against it before anything compares them.
  for (const named of files) {
    const file = isAbsolute(named) ? named : join(cwd, named);
    const verdict = perimeterVerdict({ found, file, root });

    if (verdict.decision === "ask") {
      return ask(verdict.reason);
    }
  }

  return null;
}

/**
 * The confirmation a worker's commit needs, or null (WS6-T6).
 *
 * In perimeter mode only the lead commits: a member submits its changed paths and
 * never stages or commits. The check reads the same team record the write
 * perimeter reads, and it asks rather than denies, like every guard here.
 *
 * @param {object} [payload] the hook payload
 * @returns {object|null}
 */
export function commitAsk(payload = {}) {
  const root = typeof payload.cwd === "string" ? payload.cwd : "";
  const command = payload.tool_input?.command ?? payload.toolArgs?.command ?? "";

  if (root === "" || typeof command !== "string" || !isCommitCommand(command)) {
    return null;
  }

  const found = teamOfSession(root, payload.session_id ?? payload.sessionId);

  return found === null || found.lead ? null : ask(`only the lead ${found.record.lead.sessionId} commits; ${found.member.name} submits its changed paths instead`);
}
