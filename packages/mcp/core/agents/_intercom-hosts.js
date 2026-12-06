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
    peers: "intercom_peers",
    send: "intercom_send",
    note: "`@pixu1980/pi-intercom` provides both tools; `intercom_peers` says which session is idle. The upstream extension names the same call `intercom` and documents a local broker.",
    source: "https://github.com/nicobailon/pi-intercom",
  },
  claude: {
    kind: "chat",
    peers: "ListAgents",
    send: "SendMessage",
    note: "Ask for one notice when the peer next goes idle: it arrives as a message, and that is your turn token.",
    source: "https://code.claude.com/docs/en/cross-session-messaging",
  },
  codex: {
    kind: "api",
    peers: "the thread list of the SDK",
    send: "@openai/codex-sdk",
    note: "`codex.resumeThread(id).run(prompt)` continues the peer thread from outside its window.",
    source: "https://developers.openai.com/codex/sdk",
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
    peers: "the agent list of the server API",
    send: "the sessions API",
    note: "The server exposes sessions and agents over HTTP, so the sidecar prompts the peer's session through the API instead of a chat tool.",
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
  copilot: { source: "https://docs.github.com/en/copilot", found: "the coding agent is driven by issues and pull requests, not by messages between windows" },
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
