/** @module tools/team/join - bind the reserved lead or member from its native session */
import { bindLead, bindMember } from "../../core/team/index.js";

/** Join uses runtime identity; a logical team id never substitutes for a native session id. */
export function joinAnswer(arguments_) {
  const binding = {
    repository: arguments_.repository ?? ".",
    teamId: arguments_.teamId,
    host: arguments_.host ?? "",
    runtime: arguments_.runtime ?? "local",
    sessionId: arguments_.sessionId ?? "",
  };

  if (!binding.sessionId) {
    return {
      isError: true,
      text: "Native session identity is unavailable. Read it from the host context or runtime metadata; never ask the person to supply it or generate a replacement.",
    };
  }

  try {
    const joined = arguments_.member === undefined ? bindLead(binding) : bindMember({ ...binding, name: arguments_.member });

    return joined.ok
      ? { text: `${arguments_.member ?? "Lead"} joined as ${binding.host}:${binding.runtime}:${binding.sessionId}.`, isError: false }
      : { text: joined.reason, isError: true };
  } catch (error) {
    return { text: error.message, isError: true };
  }
}
