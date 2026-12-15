/** Read the project manifest used for framework detection. */

import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Read package.json directly, or null when it is missing or unreadable.
 *
 * @param {string} projectDir
 * @returns {object|null}
 */
export function readManifest(projectDir = process.cwd()) {
  try {
    return JSON.parse(readFileSync(join(projectDir, "package.json"), "utf8"));
  } catch (error) {
    // A missing file or malformed JSON is "no manifest"; an invalid path
    // argument is a caller bug and must keep throwing, as it always did.
    if (error?.code === "ENOENT" || error instanceof SyntaxError) {
      return null;
    }

    throw error;
  }
}

export { readManifest as projectManifest };
