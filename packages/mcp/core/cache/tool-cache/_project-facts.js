/** What a guardrail verdict reads from the project, so it can be part of the cache key. */
import { projectVersions } from "../../detector/_versions.js";

/** The files a call runs the guardrails on; an empty list when it runs none. */
function checkedFiles(toolName, args) {
  if (toolName === "rule_tool_gateway_core") {
    return Array.isArray(args.files) ? args.files.map((file) => file.path) : args.code ? [undefined] : [];
  }

  return args.code && (toolName === "rule_tool_check" || args.mode === "check") ? [args.fileName] : [];
}

/**
 * The versions behind a verdict, or "" when the call reads none.
 *
 * The same code is a violation on one version and correct on an older one, so a
 * key made of the arguments alone would replay one project's verdict in another.
 *
 * @param {string} toolName
 * @param {object} [args]
 * @returns {string}
 */
export function projectFacts(toolName, args) {
  const call = args ?? {};
  const versions = checkedFiles(toolName, call).map((fileName) => projectVersions({ projectDir: call.projectDir ?? call.path, fileName }));

  return versions.length > 0 ? `\0${JSON.stringify(versions)}` : "";
}
