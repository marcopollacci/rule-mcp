/**
 * @module test/intercom
 *
 * `/rule-sidecar` is only worth its name if the peer can be reached, and no two
 * harnesses reach it the same way. The table is checked against the catalog, so
 * a host added tomorrow is either given a channel or listed as having none.
 */

import { strict as assert } from "node:assert";
import { test } from "node:test";

import { catalogHosts } from "../../cli/installers/hosts/index.js";
import { sidecarBody } from "../agents/commands/_bodies-sidecar.js";
import { ACP_FINDING, CHANNELS, LOOKED_AT, OUTBOX, intercomFor } from "../agents/_intercom.js";

test("every catalog host either has an intercom channel or a stated fallback", () => {
  const hosts = catalogHosts();
  const body = sidecarBody({ personas: [], hosts });
  const silent = hosts.filter((id) => !intercomFor(id));

  assert.ok(hosts.length >= 20, "the catalog is the list this is checked against");
  assert.equal(intercomFor("pi").send, "intercom_send", "pi uses the plugin's tool");
  assert.equal(intercomFor("claude").send, "SendMessage", "Claude uses its own cross-session tool");
  assert.equal(intercomFor("emacs"), null, "a harness with no channel has none");
  assert.equal(intercomFor(), null, "and neither does no harness at all");

  assert.ok(
    silent.every((id) => body.includes(id)),
    "every host with no channel is in the fallback list",
  );

  assert.ok(
    Object.keys(CHANNELS).every((id) => !body.includes(`(${id}`)),
    "a host with a channel is not listed as one without it",
  );

  assert.ok(body.includes(OUTBOX), "and the fallback file is named");
});

test("the body reads without a catalog too", () => {
  const body = sidecarBody();

  assert.ok(body.includes(OUTBOX), "the fallback is always there");
  assert.doesNotMatch(body, /\(\)/u, "an empty list is not printed as one");
});

test("every channel row cites a page, and every host looked at says what it found", () => {
  for (const [id, channel] of Object.entries(CHANNELS)) {
    assert.match(channel.source, /^https:\/\//u, `${id} cites the page it was read from`);
    assert.ok(channel.note.length > 20, `${id} says how the mechanism is used`);
  }

  for (const [id, entry] of Object.entries(LOOKED_AT)) {
    assert.match(entry.source, /^https:\/\//u, `${id} records the page that was opened`);
    assert.ok(entry.found.length > 10, `${id} records what that page said`);
    assert.equal(intercomFor(id), null, `${id} is a fallback host, not a channel`);
  }

  const hosts = catalogHosts();
  const unaccounted = hosts.filter((id) => !intercomFor(id) && !LOOKED_AT[id]);

  assert.deepEqual(unaccounted, [], "a catalog host is either a channel or a row in LOOKED_AT");
});

test("the evidence sweep has no silent or unreachable rows, and ACP is a finding", () => {
  for (const [id, entry] of Object.entries(LOOKED_AT)) {
    assert.doesNotMatch(entry.found, /not searched|unreachable/u, `${id} states what its page said`);
    assert.match(entry.found, /\b(?:no|not)\b/u, `${id} names the finding: ${entry.found}`);
  }

  assert.equal(intercomFor("acp"), null, "ACP is not a host channel row");
  assert.match(ACP_FINDING.spec, /^https:\/\//u);
  assert.match(ACP_FINDING.finding, /client editor to an agent process/u);
  assert.match(ACP_FINDING.finding, /No second host documents a chat-to-chat send/u);
});
