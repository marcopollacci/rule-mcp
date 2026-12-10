/**
 * @module core/team/verdict
 *
 * The reviewer's verdict: pass or fail, the batch, the gate that ran, the one
 * instruction the peer runs next, and the revision it read (WS6-T1 to T4 of the
 * intercom team plan). The three facts are the shape the sidecar plan writes
 * once; the batch is called `batchId` here because every adapter and screen
 * already names it that way.
 *
 * The revision is what makes a verdict expire. In worktree mode it is the commit;
 * otherwise it is a hash of the submitted paths as they are on disk. A verdict
 * whose revision no longer matches is refused at integration, so a pass cannot
 * cover a tree nobody reviewed.
 *
 * A fail hands the step back to its worker as a new item. A pass makes the step
 * ready for the lead, which is the only caller that ticks it.
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { item } from "./_team-items.js";
import { readTeam, writeTeam } from "./_team-record.js";

/** The outcomes a verdict may name. */
export const VERDICT_OUTCOMES = /** @type {const} */ (["pass", "fail"]);

/** One hash over the submitted paths as they are now, or `missing` per path. */
export function revisionOf({ repository, paths = [], commit }) {
  if (typeof commit === "string" && commit.trim() !== "") {
    return `commit:${commit.trim()}`;
  }

  const digest = createHash("sha256");

  for (const path of [...paths].sort()) {
    digest.update(`${path}\0`);

    try {
      digest.update(readFileSync(join(repository, path)));
    } catch {
      digest.update("missing");
    }
  }

  return `paths:${digest.digest("hex").slice(0, 16)}`;
}

/**
 * Record one verdict on a submitted assignment.
 *
 * @param {{ repository: string, teamId: string, caller: string, member: string, outcome: "pass"|"fail", gate: string, batchId: string, next: string, commit?: string, now?: number }} options
 * @returns {{ ok: true, record: object }|{ ok: false, reason: string }}
 */
export function recordVerdict({ repository, teamId, caller, member, outcome, gate, batchId, next, commit, now = Date.now() }) {
  const record = readTeam(repository, teamId);
  const target = record?.members.find((entry) => entry.name === member);

  if (!record) {
    return { ok: false, reason: `no team called "${teamId}" is recorded for this repository` };
  }

  if (!target) {
    return { ok: false, reason: `team ${teamId} has no member named "${member}"` };
  }

  if (target.sessionId === caller) {
    return { ok: false, reason: "the auditor is not the author: a member cannot review its own step" };
  }

  if (!VERDICT_OUTCOMES.includes(outcome)) {
    return { ok: false, reason: `a verdict is ${VERDICT_OUTCOMES.join(" or ")}` };
  }

  // The third fact of the shape: a verdict that names no instruction leaves the
  // worker to guess what to do with the outcome.
  if (typeof next !== "string" || next.trim() === "") {
    return { ok: false, reason: "a verdict carries the one instruction the peer runs next, in `next`" };
  }

  if (!target.assignment || target.assignment.state !== "submitted") {
    return { ok: false, reason: `${member} holds no submitted step to review` };
  }

  const revision = revisionOf({ repository, paths: target.assignment.changed ?? [], ...(commit && { commit }) });
  const verdict = { outcome, gate, batchId, next: next.trim(), revision, by: caller, at: now };
  const items =
    outcome === "fail"
      ? [
          ...(target.items ?? []),
          item({
            id: `${batchId}-fail`,
            kind: "verdict",
            text: `${gate} failed: ${member} reworks ${target.assignment.step}. Next: ${next.trim()}`,
            from: caller,
            plan: target.assignment.plan,
            step: target.assignment.step,
          }),
        ]
      : (target.items ?? []);
  const members = record.members.map((entry) =>
    entry.name === member ? { ...entry, items, assignment: { ...entry.assignment, state: outcome === "pass" ? "ready" : "open", verdict }, updatedAt: now } : entry,
  );

  return { ok: true, record: writeTeam(repository, { ...record, members }, { now }) };
}

/**
 * Why an integration may not use this verdict, or null.
 *
 * @param {{ repository: string, assignment: object }} options
 * @returns {string|null}
 */
export function staleVerdictRefusal({ repository, assignment }) {
  const verdict = assignment?.verdict;

  if (!verdict) {
    return "the step has no verdict; integration needs one";
  }

  const current = revisionOf({ repository, paths: assignment.changed ?? [], ...(verdict.revision.startsWith("commit:") && { commit: verdict.revision.slice("commit:".length) }) });

  return current === verdict.revision ? null : `the submitted paths changed after the verdict (${verdict.revision} read, ${current} now): review the current tree`;
}
