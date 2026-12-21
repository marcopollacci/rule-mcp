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
