/**
 * The hook documents `main` writes into an empty file, one per host family,
 * captured from main at d7be0b5c. A reinstall must leave each of them byte for
 * byte as it is, and the Claude project document must heal into the global one.
 */

/** The POSIX launcher every document below is written for. */
export const LAUNCHER = Object.freeze({ command: "/usr/local/bin/node", args: ["/opt/rule mcp/bin/rule-mcp.js"] });

/**
 * One document per host family, keyed by agent. `claude-project` is what main's
 * project install writes: it hands `withHooks` the server launcher, so every
 * line says `serve guard`.
 */
export const MAIN_DOCUMENTS = {
  claude: {
    hooks: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard bash  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp guard: migration and commit checks",
            },
          ],
        },
        {
          matcher: "Write|Edit|MultiEdit",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard structure  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp guard: structural change, once per task",
            },
          ],
        },
      ],
      PostToolUse: [
        {
          matcher: "Write|Edit|MultiEdit",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard write  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp guard: language and guardrails on the written file",
            },
          ],
        },
      ],
      SessionStart: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard session-start  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: session directive, handoff on resume",
            },
          ],
        },
      ],
      UserPromptSubmit: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard prompt-submit  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: prompt directive",
            },
          ],
        },
      ],
      PermissionRequest: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard permission-request  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: permission prompt open",
            },
          ],
        },
      ],
      Stop: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard stop  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: turn ended",
            },
          ],
        },
      ],
      SessionEnd: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard session-end  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: session ended",
            },
          ],
        },
      ],
    },
  },
  codex: {
    hooks: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send bash  # rule-mcp-guard',
              statusMessage: "rule-mcp: guard bash",
            },
          ],
        },
        {
          matcher: "apply_patch|Edit|Write",
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send structure  # rule-mcp-guard',
              statusMessage: "rule-mcp: guard structure",
            },
          ],
        },
      ],
      PostToolUse: [
        {
          matcher: "apply_patch|Edit|Write",
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send write  # rule-mcp-guard',
              statusMessage: "rule-mcp: guard write",
            },
          ],
        },
      ],
      SessionStart: [
        {
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send session-start  # rule-mcp-guard',
              statusMessage: "rule-mcp: session start",
            },
          ],
        },
      ],
      UserPromptSubmit: [
        {
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send prompt-submit  # rule-mcp-guard',
              statusMessage: "rule-mcp: prompt submit",
            },
          ],
        },
      ],
      Stop: [
        {
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send stop  # rule-mcp-guard',
              statusMessage: "rule-mcp: stop",
            },
          ],
        },
      ],
      SessionEnd: [
        {
          hooks: [
            {
              type: "command",
              command: 'env RULE_MCP_HOOK_HOST=codex /usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send session-end  # rule-mcp-guard',
              statusMessage: "rule-mcp: session-end",
            },
          ],
        },
      ],
    },
  },
  gemini: {
    hooks: {
      BeforeTool: [
        {
          matcher: ".*",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send bash  # rule-mcp-guard',
            },
          ],
        },
        {
          matcher: ".*",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send structure  # rule-mcp-guard',
            },
          ],
        },
      ],
      AfterTool: [
        {
          matcher: ".*",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send write  # rule-mcp-guard',
            },
          ],
        },
      ],
    },
  },
  cursor: {
    version: 1,
    hooks: {
      preToolUse: [
        {
          matcher: "Shell",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send bash  # rule-mcp-guard',
        },
        {
          matcher: "Write",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send structure  # rule-mcp-guard',
        },
      ],
      postToolUse: [
        {
          matcher: "Write",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send write  # rule-mcp-guard',
        },
      ],
      sessionStart: [
        {
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send session-start  # rule-mcp-guard',
        },
      ],
      beforeSubmitPrompt: [
        {
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send prompt-submit  # rule-mcp-guard',
        },
      ],
    },
  },
  kiro: {
    version: "v1",
    hooks: [
      {
        name: "rule-mcp-bash-guard",
        trigger: "PreToolUse",
        matcher: "shell",
        action: {
          type: "command",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send bash  # rule-mcp-guard',
        },
        timeout: 60,
        enabled: true,
      },
      {
        name: "rule-mcp-structure-guard",
        trigger: "PreToolUse",
        matcher: "write",
        action: {
          type: "command",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send structure  # rule-mcp-guard',
        },
        timeout: 60,
        enabled: true,
      },
      {
        name: "rule-mcp-write-report",
        trigger: "PostToolUse",
        matcher: "write",
        action: {
          type: "command",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send write  # rule-mcp-guard',
        },
        timeout: 60,
        enabled: true,
      },
      {
        name: "rule-mcp-session-start",
        trigger: "SessionStart",
        action: {
          type: "command",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send session-start  # rule-mcp-guard',
        },
        timeout: 60,
        enabled: true,
      },
      {
        name: "rule-mcp-prompt-submit",
        trigger: "UserPromptSubmit",
        action: {
          type: "command",
          command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" guard --send prompt-submit  # rule-mcp-guard',
        },
        timeout: 60,
        enabled: true,
      },
    ],
  },
  "claude-project": {
    hooks: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard bash  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp guard: migration and commit checks",
            },
          ],
        },
        {
          matcher: "Write|Edit|MultiEdit",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard structure  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp guard: structural change, once per task",
            },
          ],
        },
      ],
      PostToolUse: [
        {
          matcher: "Write|Edit|MultiEdit",
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard write  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp guard: language and guardrails on the written file",
            },
          ],
        },
      ],
      SessionStart: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard session-start  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: session directive, handoff on resume",
            },
          ],
        },
      ],
      UserPromptSubmit: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard prompt-submit  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: prompt directive",
            },
          ],
        },
      ],
      PermissionRequest: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard permission-request  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: permission prompt open",
            },
          ],
        },
      ],
      Stop: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard stop  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: turn ended",
            },
          ],
        },
      ],
      SessionEnd: [
        {
          hooks: [
            {
              type: "command",
              command: '/usr/local/bin/node "/opt/rule mcp/bin/rule-mcp.js" serve guard session-end  # rule-mcp-guard',
              timeout: 60,
              statusMessage: "rule-mcp: session ended",
            },
          ],
        },
      ],
    },
  },
};
