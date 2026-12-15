/** Small branch arms across the rendering, listing, team and cleaner helpers. */
import { strict as assert } from "node:assert";
import { test } from "node:test";

const { renderProject } = await import("../../tools/skill/_project-report.js");
const { compressResourceListing } = await import("../../resources/_listing.js");
const { rowFor, itemLineFor } = await import("../team/_team-lines.js");
const { findTokensaveBinary, tokensaveCommand } = await import("../tokensave/_bin.js");
const { cleanLine } = await import("../text/fingerprint/_rewrite-line.js");

test("renderProject covers failed, advisory and skipped details", () => {
  const full = renderProject({
    summary: "Summary",
    failed: [
      { id: "f1", label: "Fail one", failCount: 2, detail: ["first", "second"], suggestion: "fix it" },
      { id: "f2", label: "Fail two", failCount: 1, suggestion: "fix two" },
    ],
    advisoryCount: 2,
    advisory: [
      { id: "a1", label: "Advisory one", failCount: 1, detail: ["detail"] },
      { id: "a2", label: "Advisory two", failCount: 0 },
    ],
    skippedCount: 2,
    skipped: [
      { id: "s1", reason: "graph unavailable" },
      { id: "s2", reason: "optional" },
    ],
  });
  assert.match(full, /first/);
  assert.match(full, /Advisory two/);
  assert.match(full, /graph unavailable/);

  const empty = renderProject({ summary: "Clean", failed: [], advisoryCount: 0, advisory: [], skippedCount: 0, skipped: [] });
  assert.equal(empty, "# Project guardrails\n\nClean\n");
});

test("compressResourceListing handles null, missing labels and compression off", () => {
  assert.deepEqual(compressResourceListing(null), []);
  assert.deepEqual(compressResourceListing([{ uri: "u", mimeType: "text" }]), [{ uri: "u", mimeType: "text", name: "" }]);
  const previous = process.env.RULE_MCP_COMPRESSION_LEVEL;
  process.env.RULE_MCP_COMPRESSION_LEVEL = "off";
  try {
    const out = compressResourceListing([{ uri: "u", mimeType: "text", name: "Colour" }]);
    assert.equal(out[0].name, "Colour");
  } finally {
    if (previous === undefined) {
      delete process.env.RULE_MCP_COMPRESSION_LEVEL;
    } else {
      process.env.RULE_MCP_COMPRESSION_LEVEL = previous;
    }
  }
});

test("team member and item lines cover assignment, worktree and state arms", () => {
  const active = { name: "a", role: "backend", host: "pi", state: "active", updatedAt: Date.now(), assignment: { plan: "p.md", step: "WS1-T1" }, worktree: "/tmp/w" };
  assert.match(rowFor(active), /WS1-T1 from p\.md at \/tmp\/w/);
  assert.match(rowFor({ name: "b", role: "qa", host: "pi", state: "reserved", updatedAt: Date.now() }), /no step/);

  const old = Date.now() - 20 * 60 * 1000;
  const pending = { id: "i1", kind: "note", state: "pending", at: old };
  assert.match(itemLineFor({ name: "m" }, pending), /undelivered for/);
  assert.match(itemLineFor({ name: "m" }, { id: "i2", kind: "note", state: "delivered", at: Date.now() }), /i2/);
  assert.equal(itemLineFor({ name: "m" }, { id: "i3", kind: "note", state: "acknowledged", at: Date.now() }), "");
});

test("the binary resolver keeps its environment fallbacks", () => {
  const previousPath = process.env.PATH;
  const previousPathKey = process.env.Path;
  process.env.PATH = "";
  delete process.env.Path;
  try {
    assert.equal(findTokensaveBinary({ platform: "linux" }), undefined);
    assert.equal(tokensaveCommand([], { platform: "linux" }).file, "tokensave");
  } finally {
    process.env.PATH = previousPath;
    if (previousPathKey !== undefined) {
      process.env.Path = previousPathKey;
    }
  }
});

test("cleanLine keeps unmatched, escaped and quoted template input intact", () => {
  assert.match(cleanLine("the colour `unclosed"), /color/);
  assert.equal(cleanLine("the colour `a\\`b`"), "the color `a\\`b`");
  assert.equal(cleanLine("colour ${unclosed"), "color ${unclosed");
  const nested = "`web ${a + '}' + b ? { c: 1 } : 2}`";
  assert.equal(cleanLine(nested), nested);
  assert.equal(cleanLine("xhttps://example.com/colour"), "xhttps://example.com/color");
});
