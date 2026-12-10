/**
 * @module scripts/bench/hook-events
 *
 * The WS4-T1 spike, as a script the owner runs in three terminals instead of a
 * paragraph nobody executes.
 *
 * The question it answers: when a cross-session message or an idle notice starts
 * a turn, which hook events fire in the receiving session? `UserPromptSubmit`
 * would say the turn starts with a prompt; `Stop` alone would say the turn ended
 * with no prompt event, which is the case that decides how long a `Stop` record
 * may keep proving `idle` (WS4-T10).
 *
 * Usage:
 *   node --import ./scripts/alias-hook.mjs scripts/bench/hook-events.mjs
 *     writes a settings file under the system temp directory and prints the
 *     commands that use it.
 *
 *   claude --settings <printed path>        in terminal 1, name the session
 *   claude --settings <printed path>        in terminal 2, name the session
 *   node --import ./scripts/alias-hook.mjs scripts/bench/hook-events.mjs --watch
 *
 * Then, in terminal 2, send a message to terminal 1 and watch. Every hook that
 * fires appends one JSON row: event, time, and the payload keys it carried.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(import.meta.url);
const DIR = join(tmpdir(), "rule-mcp-hook-events");
const LOG = join(DIR, "events.jsonl");
const SETTINGS = join(DIR, "settings.json");
const EVENTS = ["SessionStart", "UserPromptSubmit", "Stop", "SessionEnd"];

/** The hook entry one event writes, invoking this script in record mode. */
const entry = (event) => ({ hooks: [{ type: "command", command: `node ${JSON.stringify(SCRIPT)} --record ${event}`, timeout: 10 }] });

/** Write the settings file and print the commands that use it. */
function setup() {
  mkdirSync(DIR, { recursive: true });

  const settings = { hooks: Object.fromEntries(EVENTS.map((event) => [event, [entry(event)]])) };

  writeFileSync(SETTINGS, `${JSON.stringify(settings, null, 2)}\n`, "utf8");

  process.stdout.write(`settings: ${SETTINGS}\nlog:      ${LOG}\n\n`);
  process.stdout.write(`terminal 1: claude --settings ${SETTINGS}\n`);
  process.stdout.write(`terminal 2: claude --settings ${SETTINGS}\n`);
  process.stdout.write(`watch:      node --import ./scripts/alias-hook.mjs ${SCRIPT} --watch\n`);
}

/** Read stdin, append one row, and answer pass-through JSON. */
async function record(event) {
  const raw = await new Promise((resolve) => {
    let text = "";

    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (text += chunk));
    process.stdin.on("end", () => resolve(text));
  });

  let keys;

  try {
    keys = Object.keys(JSON.parse(raw) ?? {});
  } catch {
    keys = ["<unparseable>"];
  }

  mkdirSync(DIR, { recursive: true });
  appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), event, keys })}\n`, "utf8");
  process.stdout.write("{}");
}

/** Print the rows as they arrive, until interrupted. */
function watch() {
  let seen = 0;

  const tick = () => {
    if (!existsSync(LOG)) {
      return;
    }

    const rows = readFileSync(LOG, "utf8").split("\n").filter(Boolean).slice(seen);

    seen += rows.length;

    for (const row of rows) {
      const { at, event, keys } = JSON.parse(row);

      process.stdout.write(`${at} ${event.padEnd(16)} keys: ${keys.join(", ") || "none"}\n`);
    }
  };

  process.stdout.write(`watching ${LOG}\n`);
  tick();
  setInterval(tick, 500);
}

const args = process.argv.slice(2);
const recordAt = args.indexOf("--record");

if (recordAt !== -1) {
  await record(args[recordAt + 1]);
} else if (args.includes("--watch")) {
  watch();
} else {
  setup();
}
