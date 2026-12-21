# WS4-T1 - a cross-session message starts a turn, 2026-12-21

Two live Claude Code 2.1.352 sessions, stream-json stdio, both started by the sidecar with the
spike settings. peer-a (session 620bb872-9e80-4ca6-9a33-46f997fac581) answered one prompt, then
peer-b (session a4db2681-5bdd-4e39-a642-2873c0e6af45) sent `SendMessage` to peer-a.

## Timeline (UTC)

| Time         | Session | What                                                         |
| ------------ | ------- | ------------------------------------------------------------ |
| 19:44:59.262 | peer-a  | `SessionStart`                                               |
| 19:44:59.642 | peer-a  | `UserPromptSubmit` for the first prompt                      |
| 19:45:02.257 | peer-a  | `Stop`, answer "ready"                                       |
| 19:45:24.274 | peer-b  | `SessionStart`                                               |
| 19:45:24.699 | peer-b  | `UserPromptSubmit`                                           |
| 19:45:29.242 | peer-b  | tool call `SendMessage` to peer-a                            |
| 19:45:29.306 | peer-a  | `UserPromptSubmit` - the cross-session message starts a turn |
| 19:45:31.209 | peer-b  | `Stop`                                                       |
| 19:45:33.221 | peer-a  | `Stop`, answer about the ping                                |

## What this answers

A cross-session message starts a turn in the receiving session and fires `UserPromptSubmit`, then
`Stop` when the turn ends. No `SessionStart` fires: the session was already open. So a `Stop`
record alone does not prove the turn came from a prompt; `UserPromptSubmit` is the event that
does. The idle notice case (`notify_when_idle`) was not exercised.

Session ids come from the peer screens and the ledger, not from the spike log: its rows carry
event name and payload keys only.
