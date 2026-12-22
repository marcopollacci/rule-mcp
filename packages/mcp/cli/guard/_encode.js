/** @module cli/guard/encode - host-shaped PreToolUse answers */

/**
 * Whether this hook payload (or env) is Codex CLI.
 *
 * Codex rejects bare `permissionDecision:allow` and `:ask` on PreToolUse
 * (openai/codex output_parser). A silent `{}` is the pass-through; ask must
 * become `decision:block` with a reason.
 *
 * @param {object} [payload]
 * @returns {boolean}
 */
export function isCodexHook(payload = {}) {
  if (process.env.RULE_MCP_HOOK_HOST === "codex") {
    return true;
  }

  return Boolean(payload?.turn_id);
}

/**
 * Whether this hook payload is Copilot CLI.
 *
 * A Copilot payload carries `toolArgs` or `transcriptPath`, or a camelCase
 * `sessionId` where every other host writes `session_id`.
 *
 * @param {object} [payload]
 * @returns {boolean}
 */
export function isCopilotHook(payload = {}) {
  return (
    process.env.RULE_MCP_HOOK_HOST === "copilot" ||
    payload?.toolArgs !== undefined ||
    payload?.transcriptPath !== undefined ||
    (typeof payload?.sessionId === "string" && payload?.session_id === undefined)
  );
}

/**
 * Shape a guard answer for the host that invoked the hook.
 *
 * Non-Codex hosts keep the Claude-compatible `permissionDecision` vocabulary.
 * Codex gets a silent object for allow, and `decision:block` for ask.
 *
 * @param {object} answer
 * @param {object} [payload]
 * @returns {object}
 */
export function encodeHookAnswer(answer = {}, payload = {}) {
  if (isCopilotHook(payload)) {
    const specific = answer?.hookSpecificOutput;
    const decision = specific?.permissionDecision;

    if (!specific || !decision || decision === "allow") {
      return {};
    }

    const reason = String(specific.permissionDecisionReason ?? "").trim();

    // Copilot can deny a tool call for real, so an ask becomes a deny with the
    // reason (WS13-T4): the perimeter is enforced, never left to a model.
    const copilotDecision = decision === "ask" ? "deny" : decision;

    return { permissionDecision: copilotDecision, ...(reason !== "" && { permissionDecisionReason: reason }) };
  }

  if (!isCodexHook(payload)) {
    return answer;
  }

  const decision = answer?.hookSpecificOutput?.permissionDecision;

  if (!decision || decision === "allow") {
    const specific = answer.hookSpecificOutput;

    if (!specific) {
      return {};
    }

    const { permissionDecision: _d, permissionDecisionReason: _r, ...rest } = specific;

    return Object.keys(rest).length > 0 ? { ...answer, hookSpecificOutput: rest } : {};
  }

  if (decision === "ask") {
    const reason = String(answer.hookSpecificOutput?.permissionDecisionReason ?? "").trim() || "rule-mcp asks for confirmation";

    return { decision: "block", reason };
  }

  return answer;
}

/**
 * Shape one lifecycle answer for the host that invoked the hook.
 *
 * Codex documents two lifecycle outputs: `hookSpecificOutput` with only
 * `hookEventName` and `additionalContext` for a context event, and
 * `decision:block` with a reason for `Stop`. An empty object is the pass-through.
 * Any other field is a Claude field Codex does not document, so it is dropped.
 *
 * @param {"session-start"|"prompt-submit"|"stop"|"session-end"|"permission-request"} kind
 * @param {object} [answer]
 * @param {object} [payload]
 * @returns {object}
 */
export function encodeLifecycleAnswer(kind, answer = {}, payload = {}) {
  if (isCopilotHook(payload)) {
    if (kind === "stop") {
      return typeof answer?.decision === "string" ? { decision: answer.decision, ...(typeof answer.reason === "string" && { reason: answer.reason }) } : {};
    }

    if (kind === "session-start") {
      const context = answer?.hookSpecificOutput?.additionalContext;

      return typeof context === "string" && context !== "" ? { additionalContext: context } : {};
    }

    // Copilot drops command-hook output for prompt submission, so nothing is claimed.
    return {};
  }

  if (!isCodexHook(payload)) {
    return answer;
  }

  if (!answer || typeof answer !== "object") {
    return {};
  }

  if (kind === "stop") {
    if (typeof answer.decision !== "string") {
      return {};
    }

    return {
      decision: answer.decision,
      ...(typeof answer.reason === "string" && { reason: answer.reason }),
      ...(answer.continue === false && { continue: false }),
    };
  }

  if (kind === "prompt-submit" || kind === "session-start") {
    const context = answer.hookSpecificOutput?.additionalContext;

    if (typeof context !== "string" || context === "") {
      return {};
    }

    return {
      hookSpecificOutput: {
        hookEventName: kind === "prompt-submit" ? "UserPromptSubmit" : "SessionStart",
        additionalContext: context,
      },
    };
  }

  return {};
}
