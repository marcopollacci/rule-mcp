# 281: Close out plan _intercom-sidecar

- **Date**: 2026-12-21
- **Status**: accepted
- **Tags**: docs, closeout, plan
- **Author**: Emiliano Pisu <pisuemiliano.1980@gmail.com>

## Context

The plan record docs/plans/_intercom-sidecar.md, "The sidecar: evidence for every channel, then a peer a command can trust", finished with 24 closed items.

## Outcome

- WS1-T1 Five channels with a citation each, and a test that fails when a row has no URL.
- WS1-T2 Eighteen hosts recorded in LOOKED_AT, with the page opened and what it said, including the three that could not be reached and why.
- WS1-T3 Get the canonical URL for Zed's ACP page, Cursor's docs and Antigravity's CLI docs from the owner, or from a network that can reach them, and replace the unreachable rows with a finding. DONE 2026-12-16: network reads resolved https://zed.dev/docs/ai/external-agents, https://cursor.com/docs (redirects to https://docs.grok.com/build) and https://antigravity.google/docs/getting-started/?tab=cli; LOOKED_AT carries findings and no unreachable rows - files: packages/mcp/core/agents/_intercom-hosts.js, packages/mcp/core/agents/_intercom.js; failing test first: packages/mcp/core/agents/**tests**/_intercom.test.mjs; gate: node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/**tests**/_intercom.test.mjs; commit: fix(intercom): ws1-t3
- WS1-T4 Verify ACP as a send channel. DONE 2026-12-16: spec overview, Zed External Agents, Grok Build and Devin show ACP is client-editor to agent process (session/new, session/prompt, session/cancel); no second host documents chat-to-chat send, so ACP_FINDING keeps it a note, not a CHANNELS row Devin documents a live endpoint; if a second host speaks it to an external client, it becomes one row that covers both, and the row states what was exercised. - files: packages/mcp/core/agents/_intercom-hosts.js, packages/mcp/core/agents/_intercom.js; failing test first: packages/mcp/core/agents/**tests**/_intercom.test.mjs; gate: node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/**tests**/_intercom.test.mjs; commit: fix(intercom): ws1-t4
- WS1-T5 Search the six that were not searched: DONE 2026-12-16: qwen overview/README, Mistral Vibe docs, Grok Build docs, Kimi platform docs and Kilo docs were read; every LOOKED_AT row has a finding and no not searched text remains qwen, vibe, grok, kimi, kilo, and qwen beyond its repository page. A host with no channel is a line in LOOKED_AT, not a silence. - files: packages/mcp/core/agents/_intercom-hosts.js, packages/mcp/core/agents/_intercom.js; failing test first: packages/mcp/core/agents/**tests**/_intercom.test.mjs; gate: node --import ./scripts/alias-hook.mjs --test packages/mcp/core/agents/**tests**/_intercom.test.mjs; commit: fix(intercom): ws1-t5
- WS2-T1 core/agents/_peer.js: given a session name, read `~/.pi/agent/sessions/<slug>/*.jsonl` and return the newest session whose last session_info entry carries that name.
- WS2-T2 The same reader returns the prompts the peer received, in order, and the assistant's last turn, so the sidecar reasons over evidence instead of a summary.
- WS2-T3 Tests: a temp home with two named sessions, a rename (the last session_info wins), a name that matches nothing, and a file that is not JSONL.
- WS3-T1 Decide idle from the transcript: the last entry is an assistant turn with no pending tool call and no queued message. Document what the reader cannot see.
- WS3-T2 The sidecar refuses to send while the peer is working, and says what it saw. This is the failure the first real run paid for: two chats executing at once.
- WS3-T3 Where the host has an idle notice (Claude Code v2.1.236+), the body asks for one instead of polling.
- WS4-T1 The verdict shape: a batch, the gate command that was run, and one instruction for the peer. Written once as text the body reuses. Done 2026-12-09: VERDICT_FIELDS and VERDICT_SHAPE in commands/_bodies-sidecar.js are that one text, exported so the team record can reuse it; core/**tests**/_sidecar-verdict.test.mjs pins the three fields and their order.
- WS4-T2 The peer's last batch is the unit of review, never its whole history: the sidecar reads the prompts and the tree, not the conversation. Done 2026-12-09: step 3 names the last finished batch, the prompts it received and the tree it left, and says the whole conversation is out of scope; a case asserts the wording.
- WS4-T3 Nothing outside docs/sidecar/ is written by the sidecar session; a test asserts the body says so. Done 2026-12-09: step 4 carries the sentence, and a case asserts it alongside the absence of any instruction to write the fix.
- WS5-T1 docs/sidecar/outbox.md named as the fallback, append-only, one line per message.
- WS5-T2 Append and tail helpers, with a test for two writers appending at once, so the outbox cannot interleave two messages into one line. Done 2026-12-09: core/agents/_outbox.js with appendMessage, tailMessages and outboxPath; one O_APPEND write per line, and a case runs two child processes appending forty lines each and finds eighty whole lines, none shared.
- WS5-T3 The body says which path it wrote, so a later reader can tell a channel message from a file message. Done 2026-12-09: step 6 makes the body name the transport and quote the line it appended; a case asserts both halves.
- WS6-T1 ADR: the channel table is a citation table. DONE 2026-12-16: ADR 278 records the citation contract, findings and ACP refusal; _intercom.test.mjs rejects silent or unreachable rows and pins ACP_FINDING A row needs a page that loaded; a host with no page is a fallback row, never a guess. - files: docs/adr/, docs/18-personas.md, packages/mcp/core/agents/commands/_bodies-sidecar.js; failing test first: scripts/**tests**/docs/docs-accuracy.test.mjs; gate: node --import ./scripts/alias-hook.mjs --test scripts/**tests**/docs/docs-accuracy.test.mjs; commit: docs(intercom): ws6-t1
- WS6-T2 docs/18-personas.md and the generated command pages: DONE 2026-12-16: census Sidecar sessions section states what /rule-sidecar does, the docs/sidecar/ write boundary and that it does not run the peer's next step; the command body says the same what the sidecar does, and what it deliberately does not do (it does not run the peer's next step). - files: docs/adr/, docs/18-personas.md, packages/mcp/core/agents/commands/_bodies-sidecar.js; failing test first: scripts/**tests**/docs/docs-accuracy.test.mjs; gate: node --import ./scripts/alias-hook.mjs --test scripts/**tests**/docs/docs-accuracy.test.mjs; commit: docs(intercom): ws6-t2
- WS6-T3 Close the plan once WS1-T3..T5 have a finding each, or record the refusals in the ADR. DONE 2026-12-16: every WS1 finding is recorded in ADR 278; ACP stays a refusal with its reason - files: docs/adr/, docs/18-personas.md, packages/mcp/core/agents/commands/_bodies-sidecar.js; failing test first: scripts/**tests**/docs/docs-accuracy.test.mjs; gate: node --import ./scripts/alias-hook.mjs --test scripts/**tests**/docs/docs-accuracy.test.mjs; commit: docs(intercom): ws6-t3
- ...and 4 more step(s) in the closed record.

### Plan prose

`/rule-sidecar` impersonates a persona for a session and orchestrates a peer chat. The command itself is written and on `main`; what this plan finishes is the part behind it:

- **The channel table** (`core/agents/_intercom.js` + `_intercom-hosts.js`) states how each harness reaches another chat, with a citation per row, and records every host whose documentation was opened. Five hosts have a documented channel today: pi (`intercom_send`/`intercom_peers` from `@pixu1980/pi-intercom`), Claude Code (`SendMessage`/`ListAgents`), Codex (`@openai/codex-sdk`: `resumeThread().run()`), Devin (REST sessions and `wss://api.devin.ai/acp/live`), opencode (server API: sessions and agents). Eighteen others are recorded with the page that was opened and what it said. - **Three pages could not be reached from the machine that ran the search**: `zed.dev/docs/agents` (404), `cursor.com/docs` (404 and a redirect away from the docs), `antigravity.google/docs` (empty). The Zed root did load, and it describes the Agent Panel and the Threads Sidebar inside one window; the protocol it speaks with external agents is ACP, client side. - **ACP is the shared protocol to watch**: Devin documents a live endpoint for it, Zed speaks it to external agents. One ACP row could cover several hosts, which is cheaper than one mechanism per product. - **Six hosts are marked not searched** (`qwen`, `vibe`, `grok`, `kimi`, `kilo`, and `qwen` beyond its repository page), so the table is honest about what was read and what was not.

The command text is the easy half. A sidecar that names a channel but cannot find the peer, cannot tell whether it is idle, and cannot read what it did is a persona talking to itself.

Depends on: nothing. The command and the channel table are on `main`; this branch continues them.

Feeds: `docs/18-personas.md` (what a persona does not do), ADR 257 (the channel table is a citation table, not a compatibility claim), ADR 272 WS5.

Shared files: `packages/mcp/core/agents/_intercom.js`, `packages/mcp/core/agents/_intercom-hosts.js`, `packages/mcp/core/agents/commands/_bodies-sidecar.js`, `packages/mcp/core/agents/transcripts/`.

Done 2026-12-06: `rule_tool_state peer=<name>` answers with the state the transcript proves (`working` when a call is unanswered, `unknown` otherwise), the peer's last prompt and its last turn, and the body refuses to send on `working`.

The SDK citation in Context is historical channel evidence. It does not prove a live Codex CLI adapter.

[Analysis section 16](../analysis/intercom.md#16-codex-cli-integration-with-the-selected-ledger-design-2026-12-07) documents the native path. [Adapters WS9](_intercom-adapters.md#ws9-codex-cli-extension-after-first-host-acceptance) and [team WS10](_intercom-team.md#ws10-codex-cli-portability-gates) hold its pending tasks.

Existing checked tasks remain pi-scoped. No Codex compatibility box is checked by this documentation change.

The channel row that names an API is a citation, not an adapter. It does not prove a live OpenCode CLI adapter.

[Analysis section 17](../analysis/intercom.md#17-opencode-cli-integration-with-the-selected-ledger-design-2026-12-07) records the API and CLI evidence. [Adapters WS11](_intercom-adapters.md#ws11-opencode-cli-extension-after-first-host-acceptance) and [team WS11](_intercom-team.md#ws11-opencode-cli-portability-gates) hold its pending tasks.

No OpenCode compatibility box is checked by this documentation change.

The pi row names a channel, and `rule_tool_state peer=` reads a transcript. Neither reads the live registry that `@pixu1980/pi-intercom` writes, so the screen answers `working` or `unknown` and never `idle`.

[Analysis section 18](../analysis/intercom.md#18-picodingagent-and-pi-intercom-under-the-selected-ledger-design-2026-12-07) records the registry and RPC surfaces. [Adapters WS12](_intercom-adapters.md#ws12-pi-runtime-extension-the-registry-and-the-socket) and [team WS12](_intercom-team.md#ws12-pi-runtime-gates) hold its pending tasks.

The checked tasks in this plan still describe the transcript reader. No pi capability box is checked by this documentation change.

The `copilot` row in `LOOKED_AT` describes the cloud coding agent, which issues and pull requests drive. The local CLI has a hook gate and no channel between windows, so a Copilot peer is pull-only.

[Analysis section 19](../analysis/intercom.md#19-github-copilot-cli-integration-with-the-selected-ledger-design-2026-12-07) records the hooks and the ACP server. [Adapters WS13](_intercom-adapters.md#ws13-github-copilot-cli-extension-after-first-host-acceptance) and [team WS13](_intercom-team.md#ws13-github-copilot-cli-portability-gates) hold its pending tasks.

No Copilot compatibility box is checked by this documentation change.

A sidecar session can name a peer, see whether it is idle, read the batch it just finished, and hand it one instruction over the channel its harness actually has, with a citation for that channel in the command text. A host with no channel gets the outbox and says so.

## Decision

Fold the record into this ADR and the session handoff, then delete the source file. The full text stays in git history.

## Consequences

docs/plans/_intercom-sidecar.md is gone from the tree; this ADR keeps what it delivered and the handoff of this session names it.

## What would end this

The work this plan closed returns: a step it dismissed reopens, and this ADR no longer explains why.
