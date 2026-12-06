/**
 * @module test/peer
 *
 * The sidecar is only as good as its reading of the other chat. A pi session is
 * one JSONL whose name is the last `session_info` row, whose turns are `message`
 * rows, and whose state is provable in exactly one case: a tool call nobody
 * answered.
 */

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { findPeer, peerState, readSession } from "../agents/_peer.js";

const home = mkdtempSync(join(tmpdir(), "rule-mcp-peer-"));
const sessions = join(home, ".pi", "agent", "sessions");

after(() => rmSync(home, { recursive: true, force: true }));

/** One session file under its project slug, newest last. */
function session(slug, file, lines) {
  const dir = join(sessions, slug);

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, file), lines.map((line) => JSON.stringify(line)).join("\n") + "\n", "utf8");
}

const info = (name) => ({ type: "session_info", name, timestamp: "2026-12-06T10:00:00.000Z" });
const user = (text) => ({ type: "message", message: { role: "user", content: [{ type: "text", text }] } });
const assistant = (text) => ({ type: "message", message: { role: "assistant", content: [{ type: "text", text }] } });
const call = (id) => ({ type: "message", message: { role: "assistant", content: [{ type: "toolCall", id }] } });
const result = (id) => ({ type: "message", message: { role: "toolResult", toolCallId: id, content: [] } });

session("--proj-a--", "2026-12-06T09-00-00Z_a.jsonl", [info("Video Engine"), user("build the parser"), assistant("done")]);
session("--proj-a--", "2026-12-06T11-00-00Z_b.jsonl", [info("Video Engine Sidecar"), user("verify the batch"), assistant("checked")]);

test("a peer is found by the name the person gave it, in any case", () => {
  const peer = findPeer("video engine sidecar", { home });

  assert.ok(peer, "the session is there");
  assert.equal(peer.name, "Video Engine Sidecar");
  assert.deepEqual(peer.prompts, ["verify the batch"], "and its prompts are the user turns, in order");
});

test("a rename wins: the last session_info row is the name", () => {
  session("--proj-b--", "2026-12-06T12-00-00Z_c.jsonl", [info("old name"), user("hello"), info("final name"), assistant("hi")]);

  assert.equal(findPeer("final name", { home })?.name, "final name", "the last row names the session");
  assert.equal(findPeer("old name", { home }), null, "and the old name no longer answers");
});

test("no file with that name is no peer, and an empty name is nothing", () => {
  assert.equal(findPeer("a chat nobody named", { home }), null);
  assert.equal(findPeer(" ".repeat(3), { home }), null);
  assert.equal(findPeer("Video Engine", { home: join(home, "nowhere") }), null, "a missing root is not a crash");
});

test("a file that is not JSONL is skipped, and a session with no rows reads as nothing", () => {
  session("--proj-c--", "2026-12-06T13-00-00Z_d.jsonl", []);
  writeFileSync(join(sessions, "--proj-c--", "2026-12-06T13-30-00Z_e.jsonl"), "not json\n", "utf8");

  assert.equal(readSession(join(sessions, "--proj-c--", "2026-12-06T13-30-00Z_e.jsonl")), null, "garbage is no session");
  assert.equal(findPeer("", { home }), null);
});

test("a tool call nobody answered is the one state the transcript proves", () => {
  session("--proj-d--", "2026-12-06T14-00-00Z_f.jsonl", [info("worker"), user("run the gate"), call("c1")]);
  session("--proj-d--", "2026-12-06T15-00-00Z_g.jsonl", [info("finished"), user("run the gate"), call("c2"), result("c2"), assistant("green")]);

  const working = findPeer("worker", { home });
  const finished = findPeer("finished", { home });

  assert.equal(peerState(working), "working", "an unanswered call means the peer is inside a tool");
  assert.equal(peerState(finished), "unknown", "and everything else is unknown, never idle by default");
  assert.equal(peerState(null), "unknown");
});
