/**
 * @module core/agents/peers/pi-presence
 *
 * What `@pixu1980/pi-intercom` publishes about every live pi session: one JSON
 * record per session under `<root>/peers/`, with the name, the cwd, the pid and
 * the `busy` flag the extension sets from the host's own `agent_start` and
 * `agent_settled` events.
 *
 * This is the one piece of WS12 that needs nothing from pi-intercom: the record
 * shape is documented, and the extension already writes it. It closes the gap
 * WS2 left open, where the transcript could prove `working` and never `idle`.
 *
 * The proof stays `hook` rather than a new value: the flag is not the reader's
 * inference, it is the host's own event, written to disk by the extension.
 * A record whose `updatedAt` is older than {@link STALE_AFTER_MS} is a suspicion,
 * not a proof, and an idle record from a process that died reads `unknown` once
 * the pid check prunes it.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** A record this old is a suspicion: the process may be hung, not idle. */
export const STALE_AFTER_MS = 150_000;

/** The registry directory inside an intercom root. */
export const PEERS_DIR = "peers";

/** Whether a pid is alive, without signaling it. */
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }

  try {
    process.kill(pid, 0);

    return true;
  } catch {
    return false;
  }
}

/**
 * Every live record under one intercom root, dead pids dropped.
 *
 * @param {{ root: string, now?: number, isAlive?: (pid: number) => boolean }} options
 * @returns {Array<object & { stale: boolean }>}
 */
export function readPresence({ root, now = Date.now(), isAlive = alive }) {
  let names;

  try {
    names = readdirSync(join(root, PEERS_DIR)).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }

  const records = [];

  for (const name of names) {
    let record;

    try {
      record = JSON.parse(readFileSync(join(root, PEERS_DIR, name), "utf8"));
    } catch {
      continue;
    }

    if (typeof record?.id !== "string" || !isAlive(Number(record.pid))) {
      continue;
    }

    records.push({ ...record, stale: now - Number(record.updatedAt ?? 0) > STALE_AFTER_MS });
  }

  return records.sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0));
}

/**
 * The record a query names, by id, exact name, id prefix, name fragment, or cwd.
 *
 * The tiers are pi-intercom's own, so a caller that can find a peer with
 * `intercom_peers` finds the same one here, and two matches are always refused
 * instead of guessed.
 *
 * @param {Array<object>} records
 * @param {{ name?: string, sessionId?: string, projectDir?: string }} query
 * @returns {{ status: "found", record: object }|{ status: "none", reason: string }|{ status: "ambiguous", candidates: object[] }}
 */
export function presenceOf(records, { name, sessionId, projectDir } = {}) {
  const scoped = projectDir === undefined ? records : records.filter((record) => record.cwd === projectDir);
  const wanted = String(name ?? "")
    .trim()
    .toLowerCase();
  const tiers = sessionId === undefined ? [] : [(record) => record.id === sessionId || record.sessionId === sessionId];

  const match =
    wanted === ""
      ? tiers
      : [
          ...tiers,
          (record) => String(record.name ?? "").toLowerCase() === wanted,
          (record) =>
            record.id.startsWith(wanted) ||
            String(record.name ?? "")
              .toLowerCase()
              .includes(wanted),
          (record) =>
            String(record.cwd ?? "")
              .toLowerCase()
              .includes(wanted),
        ];

  for (const tier of match) {
    const hits = scoped.filter(tier);

    if (hits.length === 1) {
      return { status: "found", record: hits[0] };
    }

    if (hits.length > 1) {
      return { status: "ambiguous", candidates: hits };
    }
  }

  return { status: "none", reason: `no live pi session answers to "${name ?? sessionId}" in this project` };
}
