/** @module core/team/native-session - identity instructions for the native host, never the setup user */
const SOURCES = {
  claude: "Your session id is CLAUDE_CODE_SESSION_ID: read it with `echo $CLAUDE_CODE_SESSION_ID`.",
  codex: "Read your native session id from CODEX_SESSION_ID or CODEX_THREAD_ID in your shell environment.",
  pi: "Read your native session id from PI_SESSION_ID in a shell-tool command.",
  opencode: "The server reads your native session id from per-call OpenCode metadata; omit sessionId from join when that metadata is available.",
};

/** A generated logical id never substitutes for the native runtime identity. */
export function nativeSessionHint(host) {
  return `${SOURCES[host] ?? "Read your own native session id from the host hook context."} Never ask the person for a native session id or generate a replacement. If unavailable, report the missing runtime identity.`;
}
