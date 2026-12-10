/**
 * @module tools/team/answers
 *
 * What the team tool says for the actions whose answer is a paragraph rather than
 * a status: forming a team and printing a spawn.
 *
 * The two answers carry the limits the owner chose. A team states that the
 * perimeter reads a path, not a command, so a shell can write anywhere and
 * worktree isolation is what contains a worker. A spawn names whether the caller
 * runs a command under its own permission prompts or follows the desktop app's own
 * function, and never leaves the two to be confused.
 */

/** The shell text of one argv, quoted only where a value carries a space. */
const commandText = (plan) => `\`${plan.command} ${plan.args.map((arg) => (/\s/u.test(arg) ? JSON.stringify(arg) : arg)).join(" ")}\``;

/**
 * The answer to `create`.
 *
 * @param {object} record the record written
 * @returns {string}
 */
export function createAnswer(record) {
  return [
    `Team ${record.id} reserved ${record.members.length} member(s); the lead is ${record.lead.sessionId}.`,
    "",
    "The perimeter is checked at the write tools and at a commit, by path. A shell command can write anywhere it is allowed to, so worktree isolation is what contains a worker, not this check.",
  ].join("\n");
}

/**
 * The answer to `spawn`.
 *
 * @param {object} plan the plan the adapter built
 * @returns {string}
 */
export function spawnAnswer(plan) {
  return plan.instruction ?? ["Run this under your own permission prompts:", "", commandText(plan)].join("\n");
}
