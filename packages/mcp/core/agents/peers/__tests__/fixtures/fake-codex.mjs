/**
 * A fake `codex` binary for the WS9-T2 tests.
 *
 * It asserts nothing and prints what the scenario names, because the test's job
 * is to read the command back: a queue that succeeds, an unknown thread, and the
 * documented case where `--resume` fails with a warning and the command still
 * exits zero.
 */

const args = process.argv.slice(2);
const mode = process.env.FAKE_CODEX_MODE ?? "ok";

if (!args.includes("queue")) {
  process.stderr.write("error: unexpected subcommand\n");
  process.exit(2);
}

if (!args.includes("--thread") || !args.includes("--message")) {
  process.stderr.write("error: the required --thread <THREAD> was not provided\n");
  process.exit(2);
}

if (mode === "invalid") {
  process.stderr.write("error: unknown thread 01a19a5f-0000-7000-8000-000000000000\n");
  process.exit(1);
}

if (mode === "warn") {
  process.stdout.write("queued\n");
  process.stderr.write("warning: resume failed: no running daemon for this thread\n");
  process.exit(0);
}

process.stdout.write("queued\n");
process.exit(0);
