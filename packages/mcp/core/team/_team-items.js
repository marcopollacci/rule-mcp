/**
 * @module core/team/team-items
 *
 * The items a member pulls (WS4 of the intercom team plan).
 *
 * An item is an assignment, a verdict or a note. It lives in the team record, and
 * a chat message is only a nudge to read it, which is why an item carries an id a
 * message can name and no instruction text of its own.
 *
 * Four states are kept apart on purpose: `pending` (written, never shown),
 * `delivered` (injected into a context), `acknowledged` (the member said it read
 * it) and `completed` (the step it named is done). Injection is not
 * acknowledgment, and acknowledgment is not completion.
 */

/** The kinds of item the ledger holds. */
export const ITEM_KINDS = /** @type {const} */ (["assignment", "verdict", "note"]);

/** The states an item moves through, in order. */
export const ITEM_STATES = /** @type {const} */ (["pending", "delivered", "acknowledged", "completed"]);

/** How long an item may wait before the screen calls it undelivered. */
export const UNDELIVERED_AFTER_MS = 10 * 60 * 1000;

/** One item, ready to be stored on a member. */
export function item({ id, kind, text, from, plan, step }) {
  if (typeof id !== "string" || id.trim() === "") {
    throw new Error("an item needs an id, so a message can name it without carrying it");
  }

  if (!ITEM_KINDS.includes(kind)) {
    throw new Error(`an item kind is one of ${ITEM_KINDS.join(", ")}`);
  }

  return { id, kind, text: String(text ?? ""), from: from ?? null, ...(plan && { plan }), ...(step && { step }), state: "pending", at: Date.now() };
}

/**
 * The items a member still owes: written and not yet acknowledged.
 *
 * @param {object} member
 * @param {number} [now]
 * @returns {Array<object & { undelivered: boolean, age: number }>}
 */
export function owedBy(member, now = Date.now()) {
  return (member?.items ?? [])
    .filter((entry) => entry.state === "pending" || entry.state === "delivered")
    .map((entry) => ({ ...entry, age: Math.max(0, now - Number(entry.at ?? 0)), undelivered: entry.state === "pending" && now - Number(entry.at ?? 0) > UNDELIVERED_AFTER_MS }));
}

/**
 * The text one context injection carries: the ids and what they are, never the
 * instruction itself.
 *
 * @param {object[]} items
 * @returns {string}
 */
export function injectionFor(items) {
  if (items.length === 0) {
    return "";
  }

  const lines = items.map((entry) => `- ${entry.id} (${entry.kind}): ${entry.text.split("\n", 1)[0].slice(0, 160)}`);

  return [
    "Intercom has pending items for this session. Read the ledger, then acknowledge each id.",
    ...lines,
    "Acknowledge with `rule_tool_team action=acknowledge`; reading this line is not an acknowledgment.",
  ].join("\n");
}

/**
 * Mark items delivered, so a second injection does not repeat them.
 *
 * @param {object} member
 * @param {number} [now]
 * @returns {object} the member with its items moved to `delivered`
 */
export function markDelivered(member, now = Date.now()) {
  return { ...member, items: (member.items ?? []).map((entry) => (entry.state === "pending" ? { ...entry, state: "delivered", deliveredAt: now } : entry)) };
}

/**
 * Acknowledge one item by id. An unknown id, or one already completed, is refused.
 *
 * @param {object} member
 * @param {string} id
 * @param {number} [now]
 * @returns {{ ok: true, member: object }|{ ok: false, reason: string }}
 */
export function acknowledge(member, id, now = Date.now()) {
  const entry = (member.items ?? []).find((candidate) => candidate.id === id);

  if (!entry) {
    return { ok: false, reason: `${member.name} holds no item ${id}` };
  }

  if (entry.state === "acknowledged" || entry.state === "completed") {
    return { ok: true, member };
  }

  return {
    ok: true,
    member: { ...member, items: member.items.map((candidate) => (candidate.id === id ? { ...candidate, state: "acknowledged", acknowledgedAt: now } : candidate)) },
  };
}
