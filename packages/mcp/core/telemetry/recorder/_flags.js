/** @module core/telemetry/recorder/flags */

/**
 * Whether telemetry runs at all.
 * Off with RULE_MCP_NO_TELEMETRY=1.
 *
 * @returns {boolean}
 */
export function telemetryEnabled() {
  return process.env.RULE_MCP_NO_TELEMETRY !== "1";
}

/**
 * Whether the prompt text itself is recorded, or only its length.
 * On by default. Off with RULE_MCP_NO_PROMPT_TEXT=1 or the anonymous level
 * (RULE_MCP_TELEMETRY_ANONYMOUS=1). RULE_MCP_NO_PROMPTS is the prompt-list
 * key only and no longer touches prompt text.
 *
 * @returns {boolean}
 */
export function promptsEnabled() {
  return process.env.RULE_MCP_NO_PROMPT_TEXT !== "1" && process.env.RULE_MCP_TELEMETRY_ANONYMOUS !== "1";
}

/**
 * Anonymous telemetry: no prompt text, machine id or client name.
 * On with RULE_MCP_TELEMETRY_ANONYMOUS=1 (the `telemetry=anonymous` feature).
 *
 * @returns {boolean}
 */
export function telemetryAnonymous() {
  return process.env.RULE_MCP_TELEMETRY_ANONYMOUS === "1";
}
