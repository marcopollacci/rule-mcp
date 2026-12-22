/**
 * @module core/team/team-state
 *
 * What a member's state is, and how one native session is named (WS1-T8 and T9
 * of the intercom team plan).
 *
 * A state is `reserved` before a worker exists, `active` once its native session
 * is bound, and `ended` only when an explicit event said so. A record nobody
 * refreshed is `unknown`: silence is not an ending, and it is not liveness either.
 *
 * A native identity is namespaced by host and runtime, so a pi session, a Claude
 * session and an MCP connection that happen to share an id never overwrite one
 * another. The logical member name is the fourth thing, and it is the only one a
 * person types.
 */

/** How long a member record stays a proof, in milliseconds. */
export const TEAM_STALE_AFTER_MS = 15 * 60 * 1000;

/** The states a member can hold, in the order they are reached. */
export const MEMBER_STATES = /** @type {const} */ (["reserved", "active", "ended"]);

/**
 * The key one native session is stored under.
 *
 * @param {{ host?: string, runtime?: string, sessionId?: string }|null} member
 * @returns {string}
 */
export function nativeKey(member) {
  const host = String(member?.host ?? "")
    .trim()
    .toLowerCase();
  const runtime = String(member?.runtime ?? "")
    .trim()
    .toLowerCase();
  const session = String(member?.sessionId ?? "").trim();

  return host === "" || session === "" ? "" : `${host}:${runtime || "local"}:${session}`;
}

/**
 * The state one member record proves, and how old the proof is.
 *
 * @param {object} member
 * @param {number} [now]
 * @returns {{ state: "reserved"|"active"|"ended"|"unknown", age: number }}
 */
export function memberState(member, now = Date.now()) {
  const age = Math.max(0, now - Number(member?.updatedAt ?? 0));

  if (member?.endedAt !== undefined) {
    return { state: "ended", age };
  }

  if (member?.state === "reserved") {
    return { state: "reserved", age };
  }

  if (member?.state === "active" && age > TEAM_STALE_AFTER_MS) {
    return { state: "unknown", age };
  }

  return { state: MEMBER_STATES.includes(member?.state) ? member.state : "unknown", age };
}

/**
 * Why this member may not share the lead's tree, or null.
 *
 * WS10-T5: Codex shared-tree perimeter support stays unavailable until the
 * selected human-confirmation behavior is demonstrated. The guard's encoder
 * turns an ask into `decision:block`, which is a block, not a person confirming.
 * WS11-T4: OpenCode shared-tree stays unavailable because no write gate is
 * enforced for OpenCode.
 *
 * @param {object} member
 * @returns {string|null}
 */
export function sharedTreeRefusal(member) {
  if (member?.isolation !== "shared") {
    return null;
  }

  const host = String(member?.host ?? "").toLowerCase();
  const name = member?.name ?? `a ${host || "host"} member`;

  if (host === "codex") {
    return `${name} asks for shared isolation; Codex shared-tree perimeter stays unavailable until the human-confirmation behavior is demonstrated, and the blocking encoder is not that behavior`;
  }

  if (host === "opencode") {
    return `${name} asks for shared isolation; OpenCode shared-tree perimeter stays unavailable because no write gate is enforced for OpenCode`;
  }

  if (host === "pi") {
    return `${name} asks for shared isolation; pi has no worktree flag and no write gate is enforced, so isolate the worker with git worktree add and its process directory`;
  }

  return null;
}

/**
 * Whether a binding would overwrite a native identity of another namespace.
 *
 * @param {object} member
 * @param {{ host?: string, runtime?: string, sessionId?: string }} binding
 * @returns {string|null} the reason it is refused, or null
 */
export function bindingRefusal(member, binding) {
  const current = nativeKey(member);
  const next = nativeKey(binding);

  if (next === "") {
    return "a binding needs a host and a session id";
  }

  if (
    current === "" &&
    member?.host &&
    (String(member.host).toLowerCase() !== String(binding.host).toLowerCase() ||
      String(member.runtime ?? "local").toLowerCase() !== String(binding.runtime ?? "local").toLowerCase())
  ) {
    return `this identity is reserved for ${member.host}:${member.runtime ?? "local"}; join from that host and runtime`;
  }

  if (current !== "" && current !== next) {
    return `this member is bound to ${current}; a different host or runtime is another member, not an overwrite`;
  }

  return null;
}
