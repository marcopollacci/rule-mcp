/** @module cli/guard/run - stdin payload handling and the guard entrypoint */

import { ALLOW, decide } from "./_decide.js";
import { encodeHookAnswer, encodeLifecycleAnswer } from "./_encode.js";
import { inject } from "./_inject.js";
import { readPayload, toolInputOf } from "./_payload.js";
import { commitAsk, perimeterAsk } from "./_perimeter.js";
import { handleTurn } from "./_turns.js";
import { secretFailures } from "./_secrets.js";
import { stagedFailures } from "./_staged.js";
import { decideStructure } from "./_structure.js";
import { projectDirOf, sessionIdOf } from "../../core/session/_identity.js";
import { recordTurn } from "../../core/session/_turns.js";
import { startupBind } from "../../core/team/index.js";
import { startTask } from "./_task.js";

/** Write one encoded answer; never throw out of the hook process. */
const reply = (write, answer, payload) => {
  write(JSON.stringify(encodeHookAnswer(answer, payload)));
};

/** @param {NodeJS.ReadStream} stream @returns {Promise<string>} */
export function readStdin(stream) {
  return new Promise((resolve) => {
    let data = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      data += chunk;
    });
    stream.on("end", () => resolve(data));
    stream.on("error", () => resolve(""));
  });
}

/**
The hook payload, or `{}` when there is none to read.

A TTY is not a pipe: reading one waits for a keystroke that never arrives and
stalls the session for the whole hook timeout. Anything unparseable is also
`{}`, because a session that starts without its directive is worse than a
session that starts without its handoff.

@param {NodeJS.ReadStream} stream
@returns {Promise<object>}
*/
/**
Hook entry point. Always exits 0 and answers with JSON: a guard that crashes
must not become a guard that blocks every command.

@param {"bash"|"structure"|"write"|"migration"|"commit"|"session-start"|"prompt-submit"|"permission-request"|"stop"|"session-end"} kind
@param {{
  stdin?: NodeJS.ReadStream,
  write?: (text: string) => void,
  payload?: object,
}} [io] - When `payload` is set (loop mode), stdin is not read.
*/
export async function runGuard(kind = "bash", io = {}) {
  const { stdin = process.stdin, write = (text) => process.stdout.write(text), payload: given } = io;

  if (kind === "session-start" || kind === "prompt-submit") {
    const hookPayload = given ?? (await readPayload(stdin, readStdin));

    recordTurn(kind, hookPayload);

    if (kind === "session-start") {
      // WS10-T1: the startup identity binds the reserved member before the first
      // protected action reads it. The Codex hook names its host in the env.
      startupBind({ repository: projectDirOf(hookPayload), host: process.env.RULE_MCP_HOOK_HOST, sessionId: sessionIdOf(hookPayload) });
    }

    write(JSON.stringify(encodeLifecycleAnswer(kind, inject(kind, hookPayload), hookPayload)));

    if (kind === "prompt-submit") {
      // A prompt is where one task ends and the next begins, so the structural
      // confirmation the last one gave stops covering this one (ADR 121).
      startTask(hookPayload?.cwd);
    }

    return;
  }

  if (kind === "stop" || kind === "session-end" || kind === "permission-request") {
    handleTurn(kind, given ?? (await readPayload(stdin, readStdin)), write);

    return;
  }

  let payload;

  if (given === undefined) {
    try {
      payload = JSON.parse(await readStdin(stdin));
    } catch {
      reply(write, ALLOW, {});

      return;
    }
  } else {
    payload = given;
  }

  if (kind === "structure") {
    let answer;

    try {
      answer = perimeterAsk(payload) ?? decideStructure(toolInputOf(payload), payload?.cwd);
    } catch {
      answer = ALLOW;
    }

    reply(write, answer, payload);

    return;
  }

  if (kind === "write") {
    const { runWriteHook } = await import("./_write-hook.js");

    await runWriteHook(payload, write);

    return;
  }

  const command = toolInputOf(payload).command ?? "";
  const commit = kind === "bash" ? commitAsk(payload) : null;

  try {
    reply(
      write,
      commit ??
        decide(
          command,
          kind,
          () => stagedFailures({ cwd: payload?.cwd }),
          () => secretFailures({ cwd: payload?.cwd }),
        ),
      payload,
    );
  } catch {
    reply(write, ALLOW, payload);
  }
}
