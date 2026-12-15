/**
 * @module test/tokensave/probe-status
 *
 * Contract for the status half of the probe: version and graph acceptance come
 * from public status rather than local config, the status call goes through an
 * injectable client, and the two environment switches gate both probes.
 */
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { probeFilesystem, probeTokensave, TOKENSAVE_DIR } from "../_probe.js";

/** Create a scratch project, run `build` on it, and keep it for the test. */
function scratch(build) {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-tokensave-"));

  build(dir);

  return dir;
}

/** Run `body` with environment variables set, restoring the previous values after. */
async function withEnv(values, body) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));

  Object.assign(process.env, values);

  try {
    return await body();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test("probeTokensave reports the version from status, not the local config", async () => {
  const dir = scratch((base) => {
    mkdirSync(join(base, TOKENSAVE_DIR));
    writeFileSync(join(base, TOKENSAVE_DIR, "config.json"), JSON.stringify({ last_indexed_version: "7.12.1" }));
  });

  try {
    const probe = await probeTokensave(dir, { status: async () => ({ version: "7.19.1" }) });

    assert.equal(probe.available, true);
    assert.equal(probe.version, "7.19.1");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("probeFilesystem accepts a graph written by another major", async () => {
  const dir = scratch((base) => {
    mkdirSync(join(base, TOKENSAVE_DIR));
    writeFileSync(join(base, TOKENSAVE_DIR, "config.json"), JSON.stringify({ last_indexed_version: "8.0.0" }));
  });

  try {
    assert.equal(probeFilesystem(dir).available, true, "capabilities are checked per tool, not by major");
    assert.equal((await probeTokensave(dir, { status: async () => ({ version: "8.0.0" }) })).available, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("probeTokensave keeps staleSeconds null without a status function", async () => {
  const dir = scratch((base) => mkdirSync(join(base, TOKENSAVE_DIR)));
  const calls = [];

  try {
    const probe = await probeTokensave(dir, {
      client: async (tool, args, options) => {
        calls.push({ tool, args, options });

        return { ok: true, value: { version: "7.19.1" } };
      },
    });

    assert.deepEqual(calls, [{ tool: "status", args: {}, options: { projectDir: dir } }]);
    assert.equal(probe.available, true);
    assert.equal(probe.version, "7.19.1");
    assert.equal(probe.staleSeconds, null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("probeTokensave reports a failed status call as unavailable with a diagnostic", async () => {
  const dir = scratch((base) => mkdirSync(join(base, TOKENSAVE_DIR)));

  try {
    const probe = await probeTokensave(dir, { client: async () => ({ ok: false, unavailable: true, kind: "transport", error: "spawn tokensave ENOENT" }) });

    assert.equal(probe.available, false);
    assert.equal(probe.diagnostic, "spawn tokensave ENOENT");
    assert.equal(probe.staleSeconds, null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("RULE_MCP_NO_TOKENSAVE=1 disables both probes without calling TokenSave", async () => {
  const dir = scratch((base) => mkdirSync(join(base, TOKENSAVE_DIR)));

  try {
    await withEnv({ RULE_MCP_NO_TOKENSAVE: "1" }, async () => {
      assert.equal(probeFilesystem(dir).available, false);

      const probe = await probeTokensave(dir, { status: () => assert.fail("status must not be read"), client: () => assert.fail("TokenSave must not be called") });

      assert.equal(probe.available, false);
      assert.equal(probe.version, null);
      assert.equal(probe.staleSeconds, null);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("probeFilesystem treats TOKENSAVE_STATE_DIR as a graph hint without a local marker", async () => {
  const dir = scratch(() => {});

  try {
    await withEnv({ RULE_MCP_NO_TOKENSAVE: "", TOKENSAVE_STATE_DIR: join(dir, "external-state") }, () => {
      assert.equal(probeFilesystem(dir).available, true);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
