/**
 * @module cli/guard/payload
 *
 * One accessor over the hook payloads three hosts send. Claude, Codex, Cursor
 * and Gemini use `tool_input`; Copilot sends `toolArgs`, with `toolName` beside
 * it. Reading one shape and ignoring the other is how a host silently stops
 * being guarded.
 *
 * @see docs/plan `_intercom-adapters.md` WS13-T3 - native payloads, not the Claude shapes
 */

/**
 * The tool arguments a payload carries, whichever host wrote it.
 *
 * Three spellings: `tool_input` for Claude, Codex, Cursor and Gemini, `toolArgs`
 * for Copilot, and `input` for pi, whose extension forwards the event object
 * itself.
 *
 * @param {object} [payload]
 * @returns {object}
 */
export function toolInputOf(payload = {}) {
  return payload.tool_input ?? payload.toolArgs ?? payload.input ?? {};
}

/** A patch, as the application tool names the files it touches. */
const PATCH_LINE = /^\*\*\* (?:Update|Add|Delete) File: (.+)$/gmu;

/** The strings a payload may carry a patch in. */
const PATCH_KEYS = ["patch", "input", "diff"];

/**
 * Every file a payload names, whichever host wrote it.
 *
 * A write names one path in a field (`file_path`, `path`), and Codex's
 * `apply_patch` names several inside the patch text, one per `*** Update File:`
 * or `*** Add File:` line. A shell command names none, which is why the
 * perimeter reads the path and not the process.
 *
 * @param {object} [payload]
 * @returns {string[]}
 */
export function filePathsOf(payload = {}) {
  const input = toolInputOf(payload);
  const direct = [input.file_path, input.path, input.filePath].filter((value) => typeof value === "string" && value.trim() !== "");
  const patch = PATCH_KEYS.map((key) => input[key]).find((value) => typeof value === "string" && value.includes("*** "));
  const inPatch = patch === undefined ? [] : [...patch.matchAll(PATCH_LINE)].map((match) => match[1].trim());

  return [...new Set([...direct, ...inPatch])];
}

/**
 * The tool name a payload carries, whichever host wrote it.
 *
 * @param {object} [payload]
 * @returns {string}
 */
export function toolNameOf(payload = {}) {
  return String(payload.tool_name ?? payload.toolName ?? "");
}

/**
 * The JSON payload a hook reads from stdin, or `{}` when it is a terminal or
 * unparseable. A hook answers either way, so a bad payload costs the answer, not
 * the tool call.
 *
 * @param {NodeJS.ReadStream} [stream]
 * @param {(stream: NodeJS.ReadStream) => Promise<string>} readStdin
 * @returns {Promise<object>}
 */
export async function readPayload(stream, readStdin) {
  if (stream?.isTTY) {
    return {};
  }

  try {
    return JSON.parse(await readStdin(stream)) ?? {};
  } catch {
    return {};
  }
}
