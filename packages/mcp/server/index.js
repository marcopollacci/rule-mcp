/**
 * @module server
 *
 * MCP Server bootstrap using @modelcontextprotocol/sdk.
 * Replaces the hand-rolled src/mcp/protocol.js + src/mcp/stdio.js.
 *
 * Creates a Server instance, registers tool/resource/prompt handlers
 * that delegate to the existing tool registry and core modules,
 * then connects via StdioServerTransport.
 *
 * @see module:tools/router
 * @see module:resources/index
 * @see module:prompts/index
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { pkg as package_ } from "../cli/paths/index.js";
import { registerCompletionHandler } from "./_completions.js";
import { registerToolHandlers } from "./_tool-handlers.js";
import { registerResourceHandlers } from "./_resource-handlers.js";
import { registerPromptHandlers } from "./_prompt-handlers.js";

/** @type {Server|null} */
let serverInstance = null;

/**
 * Configure an MCP Server instance with tool/resource/prompt handlers.
 * Does NOT connect a transport - that is done by startServer() (stdio)
 * or the SSE transport module.
 *
 * @returns {Server}
 */
export function createServer() {
  const server = new Server(
    {
      name: "rule-mcp",
      version: package_.version,
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
        logging: {},
        completions: {},
      },
    },
  );

  serverInstance = server;

  // ── Tool handlers ──────────────────────────────────────────────

  registerToolHandlers(server);

  registerResourceHandlers(server);

  // ── Completion handlers ────────────────────────────────────────

  // Completion is reserved for prompt arguments and resource templates only.
  // Tool argument completion is not supported by the MCP spec.
  // Returning empty completions until prompt argument completion is implemented.
  registerCompletionHandler(server);

  registerPromptHandlers(server);

  return server;
}

/**
 * Start the MCP server with stdio transport.
 * Reads JSON-RPC messages from stdin via StdioServerTransport,
 * dispatches to tool/resource/prompt handlers, writes responses to stdout.
 *
 * This function never returns - it keeps the process alive.
 *
 * @returns {Promise<void>}
 */
export async function startServer() {
  // Fails closed below the floor, before anything native loads.
  (await import("rule-mcp-shared")).assertNodeFloor();
  // A long-lived server gets guarded checks: one runaway regex must not freeze
  // the daemon (hardening F-S1); the CLI one-shot runs them inline.
  const { enableGuardedChecks } = await import("../core/guardrails/index.js");

  enableGuardedChecks();
  // A stdio server lives and dies with its client: the guard polls the parent
  // pulse and exits when it goes (the orphaned-server trap).
  const { installStdioGuard } = await import("../transport/index.js");

  installStdioGuard({ onLost: () => process.exit(0) });
  // The catalog registers the per-skill tools; the gateway and the apply tool sit
  // above it and are registered here, once, before the server answers.
  const { bootstrapCoreTools } = await import("../tools/_bootstrap.js");

  await bootstrapCoreTools();
  const server = createServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);
}

/**
 * Gracefully stop the running server, if any.
 */
export async function stopServer() {
  if (!serverInstance) {
    return;
  }

  try {
    await serverInstance.close();
  } catch {
    // ignore close errors
  }

  serverInstance = null;
}
