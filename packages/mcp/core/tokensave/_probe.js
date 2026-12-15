/** Use a local marker as a cheap hint and public status for graph details. */

import { existsSync } from "node:fs";
import { join } from "node:path";

import { callTool } from "./_client.js";

/** Project-local TokenSave marker directory. */
export const TOKENSAVE_DIR = ".tokensave";

/** A project hint for callers that cannot afford an extra CLI request. */
export function probeFilesystem(projectDir = process.cwd()) {
  const dir = join(projectDir, TOKENSAVE_DIR);
  const available = process.env.RULE_MCP_NO_TOKENSAVE !== "1" && (existsSync(dir) || Boolean(process.env.TOKENSAVE_STATE_DIR));

  return { available, dir };
}

/** Seconds since a unix timestamp, or null when the timestamp is unusable. */
function secondsSince(timestamp) {
  const value = Number(timestamp);

  return Number.isFinite(value) && value > 0 ? Math.max(0, Math.floor(Date.now() / 1000) - value) : null;
}

/**
 * Query authoritative version, branch, and freshness through public status.
 *
 * @param {string} [projectDir] - Project root (defaults to cwd)
 * @param {{ status?: () => Promise<object>, client?: Function }} [options] - An injected status reader, or the client that calls the `status` tool
 * @returns {Promise<object>} the filesystem probe plus version, branch, freshness and, on failure, `diagnostic`
 */
export async function probeTokensave(projectDir = process.cwd(), { status, client = callTool } = {}) {
  const base = probeFilesystem(projectDir);
  const unknown = { ...base, version: null, branch: null, parentBranch: null, staleSeconds: null };

  if (process.env.RULE_MCP_NO_TOKENSAVE === "1") {
    return unknown;
  }

  try {
    let live;

    if (status) {
      live = await status();
    } else {
      const result = await client("status", {}, { projectDir });

      if (!result.ok) {
        return { ...unknown, available: false, diagnostic: result.error };
      }

      live = result.value;
    }

    if (!live || typeof live !== "object" || Array.isArray(live)) {
      return { ...unknown, available: false, diagnostic: "Unexpected TokenSave status payload" };
    }

    return {
      ...base,
      available: true,
      version: live.version ?? null,
      branch: live.active_branch ?? null,
      parentBranch: live.parent_branch ?? null,
      staleSeconds: secondsSince(live.last_sync_at ?? live.last_updated),
      staleFiles: live.stale_files ?? null,
      staleCommits: live.stale_commits ?? null,
    };
  } catch (error) {
    return { ...unknown, diagnostic: error.message };
  }
}
