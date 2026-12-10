/**
 * @module core/agents/intercom-hosts
 *
 * The table: one entry per host that has a channel, and one per host whose
 * documentation was opened while looking for one. It changes with research, not
 * with behavior, so it lives apart from the code that reads it.
 */

/** The file a harness with no channel coordinates through. */
export const OUTBOX = "docs/sidecar/outbox.md";

/**
 * One entry per host that has a channel. Everything else falls back to
 * {@link OUTBOX}, and the test asserts that the two sets partition the catalog.
 *
 * @type {Record<string, { kind: "chat"|"api", peers: string, send: string, note: string }>}
 */
export const CHANNELS = {
  pi: {
    kind: "chat",
    peers: "intercom_peers, or the registry under ~/.pi/agent/intercom/peers",
    send: "intercom_send",
    note: "The extension binds one unix socket per session and publishes `busy` from the host's own start and settle events, so idle is provable while it runs. Delivery stays model-executed until the package accepts a caller-chosen envelope id.",
    source: "https://github.com/pixu1980/pi-coding-agent-extensions/tree/main/packages/pi-intercom",
  },
  claude: {
    kind: "chat",
    peers: "ListAgents",
    send: "SendMessage",
    note: "Ask for one notice when the peer next goes idle: it arrives as a message, and that is your turn token. Messaging needs 2.1.224; the notice needs 2.1.236 in both sessions, same machine, main conversation, twelve hours.",
    source: "https://code.claude.com/docs/en/cross-session-messaging",
  },
  codex: {
    kind: "api",
    peers: "the rollout under ~/.codex/sessions, or the app-server `thread/list`",
    send: "codex queue --thread <uuid> --message <text>",
    note: "The CLI queues one nudge on a session UUID; `--resume` is a separate activation that warns and still exits zero when it fails, so exit status proves queueing only.",
    source: "https://learn.chatgpt.com/docs/developer-commands",
  },
  devin: {
    kind: "api",
    peers: "the REST session list",
    send: "the REST sessions API or its ACP WebSocket",
    note: "`wss://api.devin.ai/acp/live` streams a session over the Agent Client Protocol; the REST v3 sessions endpoints create and query them.",
    source: "https://docs.devin.ai/api-reference/overview",
  },
  opencode: {
    kind: "api",
    peers: "GET /api/session, filtered by directory and excluding parentID",
    send: "POST /api/session/{id}/prompt with delivery queue and resume false",
    note: "The caller chooses the session id at create, and the prompt carries an idempotency key: the same id twice is a 409. Activation is `resume: true` or `delivery: steer`, never the default. The API is labeled experimental.",
    source: "https://opencode.ai/docs/build/api",
  },
};

/**
 * The hosts whose documentation was opened, and what it said about a channel.
 *
 * A row in {@link CHANNELS} needs a page that loaded and names the mechanism. A
 * host here either documents no inter-session messaging or could not be reached
 * from the machine that ran the search, and both answers are recorded instead of
 * guessed: a second pass starts from this map rather than from the same dead ends.
 *
 * @type {Record<string, { source: string, found: string }>}
 */
export const LOOKED_AT = {
  cline: { source: "https://docs.cline.bot", found: "no cross-session messaging documented" },
  roo: { source: "https://docs.roocode.com", found: "orchestration is subtasks inside one window, not messages between windows" },
  kiro: { source: "https://kiro.dev/docs", found: "specs, hooks and steering; no cross-session messaging documented" },
  droid: { source: "https://docs.factory.ai/", found: "no cross-session messaging on the page that loaded" },
  zed: { source: "https://zed.dev/docs", found: "the Agent Panel and the Threads Sidebar live in one window; the protocol it speaks with external agents is ACP, client side" },
  cursor: { source: "https://cursor.com/docs", found: "unreachable: HTTP 404 and a redirect away from the docs" },
  antigravity: {
    source: "https://antigravity.google/docs",
    found: "unreachable: the page returned no text, and the product page sends Gemini CLI users to antigravity.google/docs/cli",
  },
  copilot: {
    source: "https://docs.github.com/en/copilot/reference/hooks-reference",
    found:
      "GitHub Copilot CLI 1.0.103 documents hooks with a `preToolUse` deny and an `agentStop` continuation, reads `~/.copilot/hooks/` and a repository's `.claude/settings.json`, and documents no messaging between sessions; delivery is pull-only, and the cloud agent is driven by issues and pull requests",
  },
  vscode: { source: "https://code.visualstudio.com/docs/copilot/overview", found: "chat sessions and agents inside one window; no messaging between them documented" },
  jetbrains: { source: "https://www.jetbrains.com/help/ai-assistant/", found: "chat and Junie inside the IDE; no messaging between windows documented" },
  gemini: {
    source: "https://raw.githubusercontent.com/google-gemini/gemini-cli/main/README.md",
    found: "MCP servers and non-interactive runs; no cross-session messaging documented, and the harness is now enterprise-only with Antigravity CLI as the successor",
  },
  qwen: { source: "https://github.com/QwenLM/qwen-code", found: "not searched beyond the repository page" },
  vibe: { source: "https://docs.mistral.ai", found: "not searched" },
  grok: { source: "https://docs.x.ai", found: "not searched" },
  kimi: { source: "https://platform.moonshot.ai/docs", found: "not searched" },
  kilo: { source: "https://kilocode.ai/docs", found: "not searched" },
  neovim: { source: "https://neovim.io/doc/", found: "an editor with no agent runtime of its own" },
  emacs: { source: "https://www.gnu.org/software/emacs/manual/", found: "an editor with no agent runtime of its own" },
};
