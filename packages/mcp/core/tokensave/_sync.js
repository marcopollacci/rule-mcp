/** Schedule incremental TokenSave syncs after Rule MCP writes. */

import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";

import { tokensaveCommand } from "./_bin.js";
import { reasonOf } from "./_client.js";
import { probeFilesystem } from "./_probe.js";

/**
 * Default wall clock for one incremental sync.
 *
 * Five minutes: the first sync of a large tree builds the whole graph, and a
 * timer that fires mid-write leaves an index that is neither complete nor
 * usable. Every sync after that one is incremental, so the cap only ever costs
 * a run that was going to hang.
 */
export const DEFAULT_SYNC_TIMEOUT_MS = 300_000;

const execFileAsync = promisify(execFile);
const pending = new Map();

async function runSync(projectDir, exec, timeoutMs, commandOptions = {}) {
  const command = tokensaveCommand(["sync"], commandOptions);

  try {
    const result = await exec(command.file, command.args, { cwd: projectDir, timeout: timeoutMs, ...(command.shell && { shell: true }) });
    const output = `${result?.stdout ?? ""}\n${result?.stderr ?? ""}`;
    const lock = lockMessage(output);

    return lock ? { synced: false, inProgress: true, reason: lock } : { synced: true, syncedAt: Date.now() };
  } catch (error) {
    const reason = reasonOf(error);
    const lock = lockMessage(reason);

    return lock ? { synced: false, inProgress: true, reason: lock } : { synced: false, reason: reason.split("\n", 1)[0] };
  }
}

function lockMessage(output) {
  return output
    .split("\n")
    .find((line) => /sync.*(?:already running|in progress|lock (?:held|busy))|index locked/i.test(line))
    ?.trim();
}

/**
 * Sync after a write. Notifications during one run share a follow-up run,
 * because the running process may have scanned before the latest write.
 */
export async function syncIndex(projectDir = process.cwd(), { probe = probeFilesystem, exec = execFileAsync, timeoutMs = DEFAULT_SYNC_TIMEOUT_MS, find, platform } = {}) {
  if (process.env.RULE_MCP_NO_TOKENSAVE === "1" || !probe(projectDir).available) {
    return { synced: false, reason: "unavailable" };
  }

  const root = resolve(projectDir);
  const state = pending.get(root);

  if (state) {
    state.next ??= state.current.then(() => syncIndex(root, { probe, exec, timeoutMs, find, platform }));

    return state.next;
  }

  const current = runSync(root, exec, timeoutMs, { find, platform }).finally(() => pending.delete(root));

  pending.set(root, { current });

  return current;
}
