/** WS3-T7: formatter prefers a locally resolved prettier and falls back to pnpx only when none exists. */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import test from "node:test";

const { postProcessFiles, prettierInvocation } = await import("../post-process/index.js");

test("a local prettier binary is preferred and pnpx is only the fallback", () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-pp-local-"));
  const file = join(dir, "a.js");
  const marker = join(dir, "ran.txt");
  const previous = process.cwd();

  writeFileSync(file, "const a=1;\n");

  try {
    assert.deepEqual(prettierInvocation({ dir, files: [file] }), { command: "pnpx", args: ["prettier", "--write", file] }, "no local binary falls back to pnpx");

    const binDir = join(dir, "node_modules", ".bin");

    mkdirSync(binDir, { recursive: true });

    const bin = join(binDir, "prettier");

    writeFileSync(bin, `#!/bin/sh\nprintf '%s' "$@" > "${marker}"\n`);
    chmodSync(bin, 0o755);

    assert.deepEqual(prettierInvocation({ dir, files: [file] }), { command: bin, args: ["--write", file] }, "the local binary is preferred");

    process.chdir(dir);
    postProcessFiles([{ path: "a.js", status: "written", absPath: file }]);

    assert.equal(existsSync(marker), true, "the local binary ran");
    assert.match(readFileSync(marker, "utf8"), /--write/u, "with the write arguments");
  } finally {
    process.chdir(previous);
    rmSync(dir, { recursive: true, force: true });
  }
});
