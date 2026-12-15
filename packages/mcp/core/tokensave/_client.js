/**
 * @module core/tokensave/client
 *
 * The one place that knows how to call the TokenSave CLI.
 *
 * TokenSave exposes its 89 tools on two surfaces: the MCP server and
 * `tokensave tool <name>`. This module uses the CLI because the adapter runs
 * inside a Node process that is itself an MCP server and has no MCP client.
 * Every call maps to:
 *
 *     tokensave tool <name> --json --args <json> --project <path>
 *
 * Failures carry a kind so callers can distinguish command failures, missing
 * capabilities, tool errors, and malformed envelopes.
 *
 * @see module:core/tokensave/fallback - the branching helper
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { tokensaveCommand } from "./_bin.js";

const execFileAsync = promisify(execFile);

/** Default wall clock for one TokenSave call. */
export const DEFAULT_TIMEOUT_MS = 30_000;

/** Largest stdout the client will buffer. */
const MAX_BUFFER = 10 * 1024 * 1024;

/** Raised when the graph or the binary cannot answer. */
export class TokensaveUnavailableError extends Error {
  /** @param {string} message - Why the call could not be served. */
  constructor(message) {
    super(message);
    this.name = "TokensaveUnavailableError";
  }
}

/**
 * Is this a result the fallback should treat as "graph unavailable"?
 *
 * @param {unknown} result
 * @returns {boolean}
 */
export function isUnavailable(result) {
  return Boolean(result && typeof result === "object" && result.unavailable === true);
}

/**
 * Unwrap the MCP text envelope the CLI prints.
 *
 * `tokensave tool --json` prints `{ content: [{ type: "text", text }] }`. The
 * text is JSON for structured tools and plain text for the resource tools; a
 * parse failure is returned as the raw string, not thrown.
 *
 * @param {{ content?: Array<{ type?: string, text?: string }> }} envelope
 * @returns {unknown} the parsed payload, the raw text, or `null`
 */
export function parseToolEnvelope(envelope) {
  const content = Array.isArray(envelope?.content) ? envelope.content : [];
  const item = content.find((entry) => entry?.type === "text" && typeof entry.text === "string");

  if (!item) {
    return null;
  }

  try {
    return JSON.parse(item.text);
  } catch {
    return item.text;
  }
}

/** Decode and classify the CLI's MCP tool response. */
export function decodeToolResponse(stdout) {
  try {
    const envelope = JSON.parse(stdout);

    if (!Array.isArray(envelope?.content) || (envelope.isError !== undefined && typeof envelope.isError !== "boolean")) {
      throw new Error("Invalid TokenSave tool envelope");
    }

    const text = parseToolEnvelope(envelope);
    const value = envelope.structuredContent ?? text;

    if (envelope.isError) {
      return {
        ok: false,
        unavailable: true,
        kind: "tool",
        error: typeof text === "string" ? text : JSON.stringify(text ?? envelope.structuredContent) || "TokenSave tool reported an error",
      };
    }

    if (value?.ok === false) {
      return { ok: false, unavailable: true, kind: "tool", error: value.message || "TokenSave tool reported an error" };
    }

    if (value === null && envelope.content.every((entry) => entry?.type !== "text" || entry.text?.trim?.() !== "null")) {
      throw new Error("Missing TokenSave tool response payload");
    }

    return { ok: true, value };
  } catch (error) {
    return { ok: false, unavailable: true, kind: "malformed", error: reasonOf(error) };
  }
}

/** Classify subprocess failures separately from replies the tool returned. */
export function transportFailure(error) {
  const reason = reasonOf(error);
  const kind = /^(?:Error: )?config error: unknown tool:/im.test(reason) ? "unsupported" : "transport";

  return { ok: false, unavailable: true, kind, code: error?.code, error: reason };
}

/** A one-line reason from a child-process failure. */
export function reasonOf(error) {
  return String(error?.stderr || error?.message || error).trim();
}

/**
 * Call one TokenSave tool through the CLI.
 *
 * @param {string} name - Tool name, without the `tokensave_` prefix
 * @param {object} [args] - Tool parameters, serialized as `--args <json>`
 * @param {{ projectDir?: string, timeoutMs?: number, signal?: AbortSignal, exec?: Function }} [options]
 * @returns {Promise<{ ok: true, value: unknown } | { ok: false, unavailable: true, error: string }>}
 */
export async function callTool(name, args = {}, { projectDir = process.cwd(), timeoutMs = DEFAULT_TIMEOUT_MS, signal, exec = execFileAsync, find, platform } = {}) {
  const argv = ["tool", name, "--json", "--args", JSON.stringify(args), "--project", projectDir];
  const command = tokensaveCommand(argv, { find, platform });

  try {
    const { stdout } = await exec(command.file, command.args, { timeout: timeoutMs, maxBuffer: MAX_BUFFER, signal, ...(command.shell && { shell: true }) });

    return decodeToolResponse(stdout);
  } catch (error) {
    return transportFailure(error);
  }
}
