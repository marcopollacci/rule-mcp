/**
 * @module core/agents/peers/contract
 *
 * The adapter contract: what every host adapter answers, in one vocabulary.
 *
 * A host is reached through one module, and that module answers four questions:
 * which session is the peer, what state it is in, how a message reaches it, and
 * who performs each step. WS1 of the intercom adapters plan.
 *
 * The vocabulary is closed on purpose. `working`, `idle`, `unknown` and the
 * three proofs are the only answers a caller can meet, so a screen cannot print
 * a state the analysis never established. `deliver`, `wake` and `activate` are
 * separate rows because a notice is not an activation, and a host that supports
 * one and not the other must say so.
 */

import { OUTBOX } from "../_intercom-hosts.js";

/** The state of a peer, as the transcript or a host event can prove it. */
export const STATES = /** @type {const} */ (["working", "idle", "unknown"]);

/** What proved the state. `none` means the transcript could not prove anything. */
export const PROOFS = /** @type {const} */ (["hook", "transcript", "none"]);

/**
 * Who performs a capability: the model, the server, the host's own hook, or nobody.
 *
 * `hook` is the pull path: the host injects at its own event, so neither the
 * model nor this server makes the call.
 */
export const EXECUTORS = /** @type {const} */ (["model", "server", "hook", "unsupported"]);

/** One session found by name inside one project. */
export function found(session) {
  return { status: "found", session };
}

/** No session in the requested project carries that name. */
export function none(reason) {
  return { status: "none", reason };
}

/** Two sessions answer to one name in one project, so the caller must choose. */
export function ambiguous(candidates) {
  return { status: "ambiguous", candidates };
}

/**
 * The state of one peer, with what proved it.
 *
 * @param {"working"|"idle"|"unknown"} state
 * @param {"hook"|"transcript"|"none"} proof
 * @param {{ lastTurn?: object|null, batchId?: string }} [extra]
 * @returns {object}
 */
export function observed(state, proof, extra = {}) {
  return { state, proof, lastTurn: extra.lastTurn ?? null, ...(extra.batchId && { batchId: extra.batchId }), ...(extra.age !== undefined && { age: extra.age }) };
}

/** A delivery the calling model performs, stated as exact text. */
export function modelDelivery(instruction) {
  return { executor: "model", instruction };
}

/** A capability no adapter can perform, with the reason a caller can print. */
export function unsupportedCapability(reason) {
  return { executor: "unsupported", reason };
}

/**
 * The explicit answer for a host with no adapter: the outbox, never a guess.
 *
 * @param {string} host
 * @returns {{ executor: "unsupported", reason: string }}
 */
export function unsupportedFor(host) {
  return unsupportedCapability(`no adapter for "${host}" in this build; coordinate through ${OUTBOX}, one line per message, and say that you did`);
}

/**
 * The capability report, built from one row per capability.
 *
 * A string names a server or a model executor; an object is passed through, so
 * an unsupported capability keeps the reason only that host can give.
 *
 * @param {Record<string, string|object>} rows
 * @returns {Record<string, object>}
 */
export function capabilityRows(rows) {
  const report = {};

  for (const [name, value] of Object.entries(rows)) {
    report[name] = typeof value === "string" ? { executor: value } : value;
  }

  return report;
}

/**
 * The problems that make an adapter unusable, empty when it is complete.
 *
 * @param {object} adapter
 * @returns {string[]} problems, empty when the adapter satisfies the contract
 */
export function adapterProblems(adapter) {
  if (!adapter || typeof adapter !== "object") {
    return ["not an object"];
  }

  const problems = [];

  if (typeof adapter.host !== "string" || adapter.host.trim() === "") {
    problems.push("host must be a non-empty string");
  }

  for (const capability of ["discover", "observe", "deliver", "wake", "capabilities"]) {
    if (typeof adapter[capability] !== "function") {
      problems.push(`${capability} must be a function the caller can invoke`);
    }
  }

  return problems;
}
