/** Awaiting counterpart of the file-tree scan for MCP handlers. */

import { existsSync } from "node:fs";
import { join } from "node:path";

import { listFilesAsync } from "../tokensave/_files.js";
import { emptyReport, scanRecursive } from "./_scan.js";
import { scanFlat } from "./_scan-flat.js";

/**
 * Scan a directory recursively without blocking the event loop.
 *
 * @param {string} rootDir - Project root to scan
 * @param {object} [options]
 * @param {string} [options.srcDir="src"] - Source directory to scan
 * @returns {Promise<import("./_scan.js").FileTreeReport>}
 */
export async function scanFileTreeAsync(rootDir, options = {}) {
  const srcDir = options.srcDir || "src";
  const target = join(rootDir, srcDir);

  if (!existsSync(target)) {
    return emptyReport();
  }

  const { files, source } = await listFilesAsync(rootDir, { path: srcDir, union: true, ...options });

  return source === "tokensave" ? scanFlat(rootDir, srcDir, files) : scanRecursive(target, { projectDir: rootDir, srcDir });
}
