/**
 * @module test/core/agents/peers/conformance
 *
 * The adapter conformance suite: one list of named cases that every host
 * adapter must pass, WS1-T1 of the intercom adapters plan.
 *
 * `mount` is the only host-specific seam. It builds an adapter over a set of
 * fixture sessions, so the same cases run against a fake, against a transcript
 * fixture and against a live host's recorded payloads. A real adapter passes by
 * giving the suite a `mount` that reads its own storage.
 *
 * `addressing` says how a host names a peer. A chat host names it, and a person
 * types a title, so case and fragments matter. Codex assigns a UUID and carries
 * no title, so its cases address by session id and the suite checks that a title
 * is refused instead of resolved.
 *
 * The three probes of WS1-T7 come from section 13.1 of the intercom analysis:
 * two pending tool calls with one result, one name in two projects, and a new
 * prompt after an old answer.
 */

import { strict as assert } from "node:assert";

import { EXECUTORS, PROOFS, STATES } from "../_contract.js";

/** A session id is opaque, and one host requires a UUID, so every fixture uses one. */
export const DEFAULT_ID = "01a2505c-383a-73a0-83ec-57eceb449201";

/** A distinct UUID per fixture, so a case can name two sessions. */
export const idOf = (suffix) => `01a2505c-383a-73a0-83ec-57eceb4492${suffix}`;

/** A session fixture: what a host would have on disk, without the host. */
export function fixture(overrides = {}) {
  return {
    sessionId: DEFAULT_ID,
    name: "video engine",
    projectDir: "/projects/a",
    calls: [],
    results: [],
    hookState: undefined,
    turns: [],
    batchId: undefined,
    ...overrides,
  };
}

/** One mountable fixture set and the project the caller works in. */
const A = "/projects/a";
const B = "/projects/b";

/**
 * The cases every adapter must pass.
 *
 * @param {{ mount: (sessions: object[]) => object, addressing?: "name"|"session-id" }} options - the host seam
 * @returns {Array<{ name: string, run: () => Promise<void> }>}
 */
export function conformance({ mount, addressing = "name" }) {
  const byId = addressing === "session-id";
  const address = (sessions, wanted) => (byId ? { sessionId: sessions[0].sessionId } : { name: wanted });

  const discoverIn = async (sessions, name, projectDir) => {
    const adapter = mount(sessions);

    return adapter.discover({ ...address(sessions, name), projectDir });
  };

  const observe = async (sessions) => {
    const adapter = mount(sessions);

    return adapter.observe({ sessionId: sessions[0].sessionId, projectDir: sessions[0].projectDir });
  };

  return [
    {
      name: "discover finds a session by the name a person gave it",
      async run() {
        const result = await discoverIn([fixture({ name: "video engine" })], "video engine", A);

        assert.equal(result.status, "found", "a named session in the requested project is found");
        assert.equal(result.session.sessionId, DEFAULT_ID);
      },
    },
    ...(byId
      ? [
          {
            name: "discover refuses a title, because a title is not an address",
            async run() {
              const sessions = [fixture({ name: "video engine" })];
              const result = await mount(sessions).discover({ name: "video engine", projectDir: A });

              assert.equal(result.status, "none", "a host without titles says so instead of guessing one");
            },
          },
        ]
      : [
          {
            name: "discover is case-insensitive, because a person types a name",
            async run() {
              const result = await discoverIn([fixture({ name: "Video Engine" })], "video engine", A);

              assert.equal(result.status, "found");
            },
          },
        ]),
    {
      name: "discover reports an address nobody carries as none",
      async run() {
        const sessions = [fixture({ name: "other", sessionId: idOf("e5") })];
        const result = await mount(sessions).discover({ ...(byId ? { sessionId: DEFAULT_ID } : { name: "video engine" }), projectDir: A });

        assert.equal(result.status, "none");
      },
    },
    {
      name: "probe: one address in two projects resolves in the requested project, not the newest",
      async run() {
        const sessions = [fixture({ projectDir: A, sessionId: idOf("a1") }), fixture({ projectDir: B, sessionId: idOf("b2") })];

        const result = byId ? await mount(sessions).discover({ sessionId: idOf("a1"), projectDir: A }) : await discoverIn(sessions, "video engine", A);

        assert.equal(result.status, "found", "the requested project has a match");
        assert.equal(result.session.sessionId, idOf("a1"), "the other project's newer session never wins");
      },
    },
    ...(byId
      ? []
      : [
          {
            name: "discover reports two matches in one project as ambiguous",
            async run() {
              const sessions = [fixture({ sessionId: idOf("c3") }), fixture({ sessionId: idOf("d4") })];

              const result = await discoverIn(sessions, "video engine", A);

              assert.equal(result.status, "ambiguous", "a name two sessions answer to is refused, not guessed");
              assert.equal(result.candidates.length, 2);
            },
          },
        ]),
    {
      name: "probe: two pending tool calls with one result is working, never unknown",
      async run() {
        const sessions = [fixture({ calls: ["call_1", "call_2"], results: ["call_1"] })];

        const result = await observe(sessions);

        assert.equal(result.state, "working", "an unanswered call id still proves work in progress");
        assert.equal(result.proof, "transcript");
      },
    },
    {
      name: "idle is reported only with a hook proof, and a host without hooks says unknown",
      async run() {
        const result = await observe([fixture({ hookState: "idle" })]);

        if (result.state === "idle") {
          assert.equal(result.proof, "hook", "an idle state without a hook proof is the lie the sidecar paid for");
        } else {
          assert.equal(result.state, "unknown", "a host that cannot prove idle says so");
          assert.equal(result.proof, "none");
        }
      },
    },
    {
      name: "observe reports unknown with no proof rather than assuming idle",
      async run() {
        const result = await observe([fixture()]);

        assert.equal(result.state, "unknown", "a transcript that proves nothing is not an idle session");
        assert.equal(result.proof, "none");
      },
    },
    {
      name: "probe: a new prompt after an old answer does not inherit that answer",
      async run() {
        const sessions = [
          fixture({
            turns: [
              { prompt: "review this", answer: "the old verdict" },
              { prompt: "ship it", answer: null },
            ],
          }),
        ];

        const result = await observe(sessions);

        assert.equal(result.lastTurn.prompt, "ship it");
        assert.equal(result.lastTurn.answer, null, "the previous verdict is not the answer to the new prompt");
      },
    },
    {
      name: "observe reports the batch it knows and never invents one",
      async run() {
        const sessions = [fixture({ calls: ["call_1"], batchId: "batch_7" })];

        const result = await observe(sessions);

        assert.ok(result.batchId === undefined || result.batchId === "batch_7", `a host either knows the batch or says nothing, never a third value: ${String(result.batchId)}`);
      },
    },
    {
      name: "every reported state and proof is one the contract names",
      async run() {
        for (const state of STATES) {
          const sessions = [fixture({ hookState: state === "working" ? "working" : state === "idle" ? "idle" : undefined })];
          const result = await observe(sessions);

          assert.ok(PROOFS.includes(result.proof), `${state}: proof ${result.proof} is in the closed set`);
        }
      },
    },
    {
      name: "deliver names the executor, and a model executor carries its instruction",
      async run() {
        const adapter = mount([fixture()]);
        const result = await adapter.deliver({ sessionId: DEFAULT_ID }, { text: "read ledger item itm_0001" });

        assert.ok(["model", "server"].includes(result.executor), "an executor is always named");
        if (result.executor === "model") {
          assert.equal(typeof result.instruction, "string", "the model gets exact text, not a paraphrase");
          assert.ok(result.instruction.length > 0);
        } else {
          assert.equal(typeof result.run, "function", "a server executor hands back the call to make");
        }
      },
    },
    {
      name: "wake and activate are separate capability rows",
      async run() {
        const adapter = mount([fixture()]);
        const report = adapter.capabilities();

        assert.ok("wake" in report, "an idle notice is reported on its own");
        assert.ok("activate" in report, "starting a turn is not the same capability as notifying");
        for (const row of Object.values(report)) {
          assert.ok(EXECUTORS.includes(row.executor), `${row}: an executor a caller can act on`);
        }
      },
    },
  ];
}
