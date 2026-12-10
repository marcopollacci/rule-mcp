/**
 * @module test/core/agents/peers/pi-intercom
 *
 * WS12-T3 of the intercom adapters plan: the pi channel's server-side delivery,
 * exercised against the argv and the exit codes the upstream CLI documents, with
 * a fake subprocess. Nothing here reimplements the wire: the extension ships
 * `bin/pi-intercom.mjs send`, and rule-mcp spawns it the way the Codex adapter
 * spawns `codex queue`.
 *
 * The upstream answers with JSON on `--json`: exit `0` accepted with an
 * `envelopeId`, `1` refused (unknown sender, a refused command, the rate limit,
 * an ambiguous recipient), `2` misuse and `3` no live peer. A repeated `--id` is
 * answered without a second delivery, so the id is the idempotency key and this
 * side only has to pass it.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

const { PI_INTERCOM_BIN, piIntercomArgv } = await import("../_pi-intercom-argv.js");
const { runPiIntercomSend, sendOutcome } = await import("../_pi-intercom-run.js");

/** A spawn result, the way `spawnSync` reports one. */
const result = (status, stdout = "", stderr = "") => ({ status, stdout, stderr });

test("the argv is one send, and never a shell string", () => {
  const argv = piIntercomArgv({ to: "video engine", text: "/intercom peers", kind: "command", id: "ledger:item-1" });

  assert.equal(argv.ok, true);
  assert.equal(argv.command, PI_INTERCOM_BIN, "the bin the package ships");
  assert.deepEqual(argv.args, ["send", "--to", "video engine", "--text", "/intercom peers", "--kind", "command", "--id", "ledger:item-1", "--json"]);
  assert.equal(argv.args.includes(">") || argv.args.includes("|"), false, "a message is one argv entry, not a pipeline");
});

test("the kind defaults to a message, and PI_INTERCOM_BIN is the binary", () => {
  const argv = piIntercomArgv({ to: "peer", text: "look at batch 7" });
  const override = piIntercomArgv({ to: "peer", text: "x", bin: "/opt/pi-intercom.mjs" });

  assert.deepEqual(argv.args, ["send", "--to", "peer", "--text", "look at batch 7", "--kind", "message", "--json"]);
  assert.equal(override.args[0], "/opt/pi-intercom.mjs", "an explicit bin wins over the name on PATH");
  assert.equal(override.command, process.execPath, "and a script bin is run by this node");
});

test("a script path is run by this node, so the exec bit is never the question", () => {
  const argv = piIntercomArgv({ to: "peer", text: "x", bin: "/repo/packages/pi-intercom/bin/pi-intercom.mjs" });

  assert.equal(argv.ok, true);
  assert.equal(argv.command, process.execPath, "the node running rule-mcp runs the script");
  assert.deepEqual(argv.args.slice(0, 2), ["/repo/packages/pi-intercom/bin/pi-intercom.mjs", "send"], "the script comes before the subcommand");
  assert.equal(piIntercomArgv({ to: "peer", text: "x", bin: "pi-intercom" }).command, "pi-intercom", "a bin name is not a script");
});

test("a caller error is refused before anything is spawned", () => {
  for (const [name, input, pattern] of [
    ["no recipient", { text: "x" }, /peer name/u],
    ["no text", { to: "peer" }, /message text/u],
    ["an unknown kind", { to: "peer", text: "x", kind: "shout" }, /kind must be one of/u],
    ["a multi-line id", { to: "peer", text: "x", id: "a\nb" }, /one line/u],
    ["an id over 128 characters", { to: "peer", text: "x", id: "a".repeat(129) }, /1 to 128/u],
  ]) {
    const argv = piIntercomArgv(input);

    assert.equal(argv.ok, false, `${name}: refused`);
    assert.deepEqual(argv.args, [], `${name}: nothing to run`);
    assert.ok(
      argv.reasons.some((reason) => pattern.test(reason)),
      `${name}: the reason names what is wrong`,
    );
  }
});

test("an accepted send reports the envelope id and whether it queued", () => {
  const outcome = sendOutcome({ status: 0, stdout: '{"root":"/tmp/r","ok":true,"envelopeId":"ledger:item-1","queued":false,"peer":{"name":"video engine"}}' });

  assert.equal(outcome.accepted, true);
  assert.equal(outcome.envelopeId, "ledger:item-1", "the id the caller chose comes back");
  assert.equal(outcome.queued, false, "queued is reported, not assumed");
  assert.equal(outcome.refused, false);
});

test("a name that matches nothing is refused with the candidates the command printed", () => {
  // The payload below is what `pi-intercom 0.1.0+controller` answers on this
  // machine for a name that matches nothing: exit 3, and `error` with the names
  // it could have meant.
  const outcome = sendOutcome({
    status: 3,
    stdout: String.raw`{"root":"/tmp/intercom","ok":false,"error":"no session matches \"zzz\"","candidates":[{"id":"01a2460d","name":"Video Engine","cwd":"/projects/app"}]}`,
  });

  assert.equal(outcome.accepted, false);
  assert.equal(outcome.refused, true);
  assert.match(outcome.reason, /no session matches/u, "the command's own words, not a guess about exit codes");
  assert.equal(outcome.exit, 3);
});

test("every documented exit code maps to one outcome", () => {
  const refused = sendOutcome({ status: 1, stdout: '{"ok":false,"refused":true,"reason":"unknown sender session"}' });
  const ambiguous = sendOutcome({ status: 1, stderr: "two peers answer: a, b" });
  const misuse = sendOutcome({ status: 2, stderr: "missing --to" });
  const nobody = sendOutcome({ status: 3 });

  assert.equal(refused.refused, true);
  assert.match(refused.reason, /unknown sender/u, "the upstream's own reason is carried");
  assert.equal(ambiguous.refused, true);
  assert.match(ambiguous.reason, /two peers answer/u, "an unparseable refusal falls back to stderr");
  assert.equal(misuse.refused, true);
  assert.match(misuse.reason, /--to/u);
  assert.equal(nobody.accepted, false);
  assert.match(nobody.reason, /no live peer/u, "exit 3 is named for what it means");
});

test("a spawn that never started is refused, and names the binary", () => {
  const outcome = sendOutcome({ status: null, error: new Error("spawn pi-intercom ENOENT") });

  assert.equal(outcome.accepted, false);
  assert.match(outcome.reason, /pi-intercom/u, "the reason names what could not be run");
});

test("the runner spawns the argv and hands back the outcome", () => {
  const calls = [];
  const spawn = (command, args) => {
    calls.push({ command, args });

    return result(0, '{"ok":true,"envelopeId":"itm_0007","queued":true}');
  };

  const run = runPiIntercomSend({ to: "video engine", text: "read item itm_0007", id: "itm_0007", spawn });

  assert.equal(run.accepted, true);
  assert.equal(run.envelopeId, "itm_0007");
  assert.equal(run.queued, true);
  assert.equal(calls.length, 1, "one spawn per send");
  assert.equal(calls[0].command, PI_INTERCOM_BIN);
  assert.equal(calls[0].args.includes("read item itm_0007"), true, "the text is one argv entry");
});

test("the runner refuses an invalid call without spawning", () => {
  const calls = [];
  const run = runPiIntercomSend({ text: "x", spawn: (...args) => calls.push(args) });

  assert.equal(run.accepted, false);
  assert.deepEqual(calls, [], "a refused call never reaches the host");
  assert.match(run.reason, /peer name/u);
});
