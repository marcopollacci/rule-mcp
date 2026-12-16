/** Extra uninstall output rows: swept files, kept user files and verified absences. */

import { section } from "./_tui.js";

/**
 * Render the full paths the uninstall table would truncate.
 *
 * @param {object} result
 * @returns {string[]}
 */
export function uninstallFileSections(result) {
  const lines = [];
  const swept = (result.swept ?? []).filter((entry) => entry && typeof entry === "object" && entry.file && (entry.status === "removed" || entry.status === "planned"));

  if (swept.length > 0) {
    lines.push("", section("Swept files", "🧹"), ...swept.map((entry) => `  ${entry.agent ?? ""} ${entry.file}`.trimEnd()));
  }

  const kept = result.kept ?? [];

  if (kept.length > 0) {
    lines.push("", section("Kept user files", "🔒"), ...kept.map((entry) => `  ${typeof entry === "string" ? entry : entry.file}`));
  }

  const absent = result.verifiedAbsent ?? [];

  if (absent.length > 0) {
    lines.push("", section("Verified absent", "✅"), ...absent.map((file) => `  ${file}`));
  }

  return lines;
}
