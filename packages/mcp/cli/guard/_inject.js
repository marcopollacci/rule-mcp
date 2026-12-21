/** @module cli/guard/inject - the context injected into a session start */

import { promptDirective, sessionDirective } from "../../core/index.js";
import { projectDirOf, sessionIdOf } from "../../core/session/_identity.js";
import { resumeContext } from "../../core/session/resume/index.js";
import { pullContext } from "../../core/team/index.js";
import { isCopilotHook } from "./_encode.js";

/**
 * The context-injecting hooks. No decision.
 *
 * The directive is the same whatever the user typed, but the SessionStart
 * payload carries one thing prose cannot know: whether this is a resumed
 * session. When it is, the verified handoff goes in behind the directive, so a
 * user who typed `resume` and nothing else starts where they stopped.
 *
 * @param {"session-start"|"prompt-submit"} kind
 * @param {{ source?: string, cwd?: string, session_id?: string, sessionId?: string }} [payload] - The hook payload, when there is one
 * @returns {object} hook output
 */
export function inject(kind, payload = {}) {
  const hookEventName = kind === "session-start" ? "SessionStart" : "UserPromptSubmit";

  const sessionId = sessionIdOf(payload);
  const cwd = projectDirOf(payload);

  if (kind !== "session-start") {
    const owed = cwd === undefined ? "" : pullContext({ repository: cwd, ...(sessionId && { sessionId }) });
    const additionalContext = [promptDirective(cwd, sessionId), owed].filter(Boolean).join("\n\n");

    return additionalContext ? { hookSpecificOutput: { hookEventName, additionalContext } } : { hookSpecificOutput: { hookEventName } };
  }
  // Directive first: it states how to work, and the handoff is what to work on.
  // Copilot has no prompt hook, so the ledger pull rides sessionStart too (WS13-T3).
  const owed = isCopilotHook(payload) && cwd !== undefined ? pullContext({ repository: cwd, ...(sessionId && { sessionId }) }) : "";
  const additionalContext = [sessionDirective(cwd, sessionId), resumeContext(payload), owed].filter(Boolean).join("\n\n");

  return additionalContext ? { hookSpecificOutput: { hookEventName, additionalContext } } : { hookSpecificOutput: { hookEventName } };
}
