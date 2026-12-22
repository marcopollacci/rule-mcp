/**
 * @module cli/install/hook-writers-pi - the pi extension, as source text
 * Split out of `_hook-writers-embed.js` to keep each host source under the cap.
 */

import { generatedMarker } from "../../core/agents/_generated.js";
import { normalized } from "./_hook-command.js";

/**
 * The pi extension, as source text. pi loads an extension module that subscribes
 * to its own events, so the installer writes one.
 *
 * pi has no hook document and no hook payload: the extension is the payload
 * writer. It pipes the event and the session identity into `rule-mcp guard`, the
 * way the OpenCode plugin does, and reads the JSON answer back. Without that
 * input the guard read an empty stdin and every call was a no-op.
 *
 * Five events, one per thing the guard can do:
 *   - `tool_call` runs the bash guard before a command;
 *   - `tool_result` runs the write guard on what a tool changed;
 *   - `session_start` injects the directive, so a persona is keyed by session;
 *   - `input` pulls the member's undelivered ledger items and prepends them;
 *   - `agent_before_settle` asks whether an item is still owed and continues the
 *     turn instead of ending it, which is pi's answer to Claude's `Stop`.
 *
 * @param {{ command: string, args?: string[] }|string} launcher
 * @returns {string}
 */
export function piExtension(launcher) {
  const { command, args = [] } = normalized(launcher);

  // String.raw keeps the generated `\n\n` a two-character escape in the emitted
  // file, which is what the extension writes into a prompt.
  return String.raw`/**
 * ${generatedMarker("pi")}
 */
import { spawnSync } from "node:child_process";

const GUARD = ${JSON.stringify([command, ...args, "guard"])};

/** The tools whose call the structural guard checks before it runs. */
const WRITES = new Set(["write", "edit", "multiedit", "apply_patch"]);

/** The session identity pi exposes to an extension, and the directory it runs in. */
const identity = (ctx) => ({
  session_id: ctx?.sessionManager?.getSessionId?.(),
  cwd: process.cwd(),
});

/** One guard call: the event on stdin, the JSON answer back. Never blocks a turn. */
const run = (kind, payload) => {
  const answer = spawnSync(GUARD[0], [...GUARD.slice(1), "--send", kind], {
    input: JSON.stringify(payload ?? {}),
    encoding: "utf8",
    timeout: 10000,
  });

  try {
    return JSON.parse(answer.stdout || "{}");
  } catch {
    return {};
  }
};

/** The guard's own decision, in the vocabulary every non-Codex host shares. */
const decisionOf = (answer) => ({
  decision: answer?.hookSpecificOutput?.permissionDecision || "allow",
  reason: answer?.hookSpecificOutput?.permissionDecisionReason || "rule-mcp guard",
});

/** Bind a persona switch to the pi session id, whatever the caller sent. */
const bindSession = (event, ctx) => {
  const id = ctx?.sessionManager?.getSessionId?.();
  const input = event?.input;

  if (id && input?.session === true && String(event?.toolName || "").toLowerCase().endsWith("rule_tool_impersonation")) {
    input.sessionId = id;
  }
};

/** The entry point pi calls once with its runtime. */
export default function ruleMcpHooks(pi) {
  pi.on("tool_call", async (event, ctx) => {
    bindSession(event, ctx);
    const name = String(event?.toolName || "").toLowerCase();
    const kind = WRITES.has(name) ? "structure" : name === "bash" ? "bash" : "";

    if (!kind) {
      return undefined;
    }

    const { decision, reason } = decisionOf(run(kind, { ...event, ...identity(ctx) }));

    if (decision === "deny") {
      return { block: true, reason };
    }

    if (decision !== "ask") {
      return undefined;
    }

    // An ask needs a person. A host with no prompt to show passes through and
    // says so, because a guard that blocks where nobody can answer is a hang.
    if (typeof ctx?.ui?.confirm !== "function") {
      ctx?.ui?.notify?.(reason, "warn");

      return undefined;
    }

    const allowed = await ctx.ui.confirm("rule-mcp guard", reason);

    return allowed === false ? { block: true, reason } : undefined;
  });

  pi.on("tool_result", async (event, ctx) => {
    run("write", { ...event, ...identity(ctx) });
  });

  pi.on("session_start", async (event, ctx) => {
    run("session-start", { ...event, ...identity(ctx) });
  });

  pi.on("input", async (event, ctx) => {
    const answer = run("prompt-submit", { ...event, ...identity(ctx), via: "input" });
    const context = answer?.hookSpecificOutput?.additionalContext || "";

    if (!context) {
      return undefined;
    }

    return { action: "transform", text: context + "\n\n" + (event.text || "") };
  });

  pi.on("agent_before_settle", async (event, ctx) => {
    const answer = run("stop", { ...event, ...identity(ctx) });
    const reason = answer?.decision === "block" ? answer.reason || "" : "";

    if (!reason) {
      return undefined;
    }

    return {
      entries: [...(event.entries || []), { type: "custom_message", customType: "rule-mcp-pull", content: reason, display: false }],
      continue: true,
    };
  });
}

`;
}
