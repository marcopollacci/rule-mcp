/** Distribution channels: manifest templates, rendering and release wiring. */
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const version = JSON.parse(read("package.json")).version;
const render = join(root, "scripts", "distribution", "render.mjs");

test("the committed Homebrew formula and Windows manifests track this version", () => {
  const formula = read("scripts/distribution/homebrew/rule-mcp.rb");
  assert.match(formula, /class RuleMcp < Formula/u);
  assert.ok(formula.includes(`releases/download/v${version}/rule-mcp-${version}.tgz`));
  assert.match(formula, /^ {2}sha256 "[0-9a-f]{64}"$/mu);
  assert.match(formula, /depends_on "node@24"/u);
  assert.match(formula, /rule-mcp install --agent all/u);
  const winget = read("scripts/distribution/winget/pixu1980.rule-mcp.yaml");
  assert.ok(winget.includes(`PackageVersion: "${version}"`));
  assert.match(winget, /InstallerSha256: [0-9a-f]{64}/u);
  const scoop = JSON.parse(read("scripts/distribution/scoop/rule-mcp.json"));
  assert.equal(scoop.version, version);
  assert.ok(scoop.architecture["64bit"].url.endsWith(`/v${version}/rule-mcp-${version}.tgz`));
  assert.match(scoop.architecture["64bit"].hash, /^[0-9a-f]{64}$/u);
});

test("the renderer pins every manifest to one tarball and verify rejects drift", () => {
  const dir = mkdtempSync(join(tmpdir(), "rule-mcp-distribution-"));
  const dist = join(dir, "dist");
  const out = join(dir, "out");
  mkdirSync(dist, { recursive: true });
  const bytes = Buffer.from("fake release tarball");
  writeFileSync(join(dist, "rule-mcp-9.9.9.tgz"), bytes);
  const hash = createHash("sha256").update(bytes).digest("hex");
  try {
    execFileSync(process.execPath, [render, "--dist", dist, "--version", "v9.9.9", "--out", out], { encoding: "utf8" });
    const formula = readFileSync(join(out, "rule-mcp.rb"), "utf8");
    assert.ok(formula.includes(`sha256 "${hash}"`));
    assert.ok(formula.includes("releases/download/v9.9.9/rule-mcp-9.9.9.tgz"));
    assert.ok(readFileSync(join(out, "pixu1980.rule-mcp.yaml"), "utf8").includes(`InstallerSha256: ${hash}`));
    assert.equal(JSON.parse(readFileSync(join(out, "rule-mcp.json"), "utf8")).architecture["64bit"].hash, hash);
    execFileSync(process.execPath, [render, "--dist", dist, "--version", "v9.9.9", "--verify", out], { encoding: "utf8" });
    const same = join(dir, "same-dist");
    const sameOut = join(dir, "same-out");
    mkdirSync(same, { recursive: true });
    writeFileSync(join(same, `rule-mcp-${version}.tgz`), bytes);
    execFileSync(process.execPath, [render, "--dist", same, "--version", version, "--out", sameOut], { encoding: "utf8" });
    execFileSync(process.execPath, [render, "--dist", same, "--version", version, "--verify", sameOut], { encoding: "utf8" });
    writeFileSync(join(out, "rule-mcp.rb"), "tampered");
    const rejected = spawnSync(process.execPath, [render, "--dist", dist, "--version", "v9.9.9", "--verify", out], { encoding: "utf8" });
    assert.notEqual(rejected.status, 0, "a stale manifest fails the verification");
    assert.match(rejected.stderr, /manifest mismatch/u);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the release workflow renders manifests after the tarball and publishes them", () => {
  const workflow = read(".github/workflows/release.yml");
  const build = workflow.indexOf("  build:");
  const verify = workflow.indexOf("  verify:");
  const manifests = workflow.indexOf("  manifests:");
  const release = workflow.indexOf("  release:");
  assert.ok(build !== -1 && verify !== -1 && manifests !== -1 && release !== -1);
  assert.ok(build < manifests && verify < manifests && manifests < release, "manifests wait for build and verify and run before release");
  const block = workflow.slice(manifests, release);
  assert.match(block, /node scripts\/distribution\/render\.mjs --dist dist --version "\$GITHUB_REF_NAME" --out manifest-dist/u);
  assert.match(block, /--verify manifest-dist/u);
  assert.match(block, /name: distribution-manifests/u);
  assert.ok(workflow.slice(release).includes("name: distribution-manifests"));
  assert.ok(workflow.slice(release).includes("manifests/*"));
  assert.match(block, /permissions:\n\s+contents: read/u);
});

test("the docs carry one channel table, Node 24 and the OS limits", () => {
  const install = read("docs/04-install.md");
  for (const command of [
    "brew install --formula ./rule-mcp.rb",
    "brew uninstall rule-mcp",
    "scripts/distribution/linux/install.sh",
    "winget install --id pixu1980.rule-mcp -e",
    "winget uninstall pixu1980.rule-mcp",
    "scoop install ./rule-mcp.json",
    "scoop uninstall rule-mcp",
  ]) {
    assert.ok(install.includes(command), `docs/04-install.md names ${command}`);
  }
  assert.match(install, /Node 24 or newer/u);
  assert.match(install, /systemd\/user\/rule-mcp\.service/u);
  assert.match(install, /no guard daemon and no launchd equivalent/u);
  const release = read("docs/08-release.md");
  assert.match(release, /\| `manifests` \|/u);
  assert.ok(!release.includes("There is no npm package, Homebrew formula"));
});

test("the Linux installer is a valid shell script with the Node floor and config path", () => {
  const script = read("scripts/distribution/linux/install.sh");
  execFileSync("bash", ["-n", join(root, "scripts", "distribution", "linux", "install.sh")]);
  assert.match(script, /NODE_MIN=24/u);
  assert.match(script, /\/opt\/rule-mcp/u);
  assert.match(script, /\/usr\/local\/bin/u);
  assert.match(script, /\.rule-mcp\/config\/install\.json/u);
});
