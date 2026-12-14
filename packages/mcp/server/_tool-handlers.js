/** @module server/tool-handlers - tools keep the native identity carried by each request */
import { ListToolsRequestSchema, CallToolRequestSchema, ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { rememberClient } from "./_client-info.js";
import { listTools, callTool } from "../tools/router/index.js";
import { decorateWithTokensave } from "../core/agents/_token-pipeline.js";

/** OpenCode documents this per-call key; a pooled server's environment is not a session identity. */
function nativeArguments(name, arguments_, metadata) {
  const sessionId = metadata?.["ai.opencode/sessionID"];

  if (typeof sessionId !== "string" || sessionId.trim() === "") {
    return arguments_;
  }

  if (name === "rule_tool_team") {
    return { ...arguments_, caller: sessionId, ...(arguments_.action === "join" && { host: "opencode", sessionId }) };
  }

  return name === "rule_tool_impersonation" && arguments_.session === true ? { ...arguments_, sessionId } : arguments_;
}

/** Register list and call handlers, enriching only the tools that consume native session identity. */
export function registerToolHandlers(server) {
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: listTools() }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: arguments_, _meta } = request.params;

    rememberClient(server);

    if (!name) {
      throw new McpError(ErrorCode.InvalidParams, "Tool name is required");
    }

    const args = nativeArguments(name, arguments_ ?? {}, _meta);
    const result = await callTool(name, args);

    return decorateWithTokensave(name, result, args);
  });
}
