#!/usr/bin/env node
/**
 * Render the Homebrew, Winget and Scoop manifests for one release tarball.
 *
 * The tarball must exist before the manifests are rendered: its SHA-256 is the
 * hash the channels pin. `--verify` recomputes the same output and fails when a
 * manifest is missing, stale or tampered.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/** The manifest templates kept in the repository. */
export const TEMPLATES = {
  homebrew: join(HERE, "homebrew", "rule-mcp.rb"),
  winget: join(HERE, "winget", "pixu1980.rule-mcp.yaml"),
  scoop: join(HERE, "scoop", "rule-mcp.json"),
};

const replaceField = (text, pattern, value, field) => {
  const next = text.replace(pattern, value);

  if (next === text) {
    throw new Error(`manifest template is missing ${field}`);
  }

  return next;
};

/**
 * Render the three manifests from the templates and one tarball.
 *
 * @param {{ dist: string, version: string, templates?: Record<string, string> }} options
 * @returns {Array<{ name: string, content: string }>}
 */
export function renderManifests({ dist, version, templates = TEMPLATES }) {
  const clean = String(version).replace(/^v/u, "");
  const tarball = join(dist, `rule-mcp-${clean}.tgz`);

  if (!existsSync(tarball)) {
    throw new Error(`release tarball missing: ${tarball}`);
  }

  const sha256 = createHash("sha256").update(readFileSync(tarball)).digest("hex");
  const url = `https://github.com/pixu1980/rule-mcp/releases/download/v${clean}/rule-mcp-${clean}.tgz`;
  const homebrew = replaceField(
    replaceField(
      replaceField(readFileSync(templates.homebrew, "utf8"), /^  url ".*"$/mu, `  url "${url}"`, "url"),
      /^  sha256 "[0-9a-f]{64}"$/mu,
      `  sha256 "${sha256}"`,
      "sha256",
    ),
    /^  version ".*"$/mu,
    `  version "${clean}"`,
    "version",
  );
  const winget = replaceField(
    replaceField(
      replaceField(readFileSync(templates.winget, "utf8"), /^PackageVersion: ".*"$/mu, `PackageVersion: "${clean}"`, "PackageVersion"),
      /^(\s*)InstallerUrl: .*$/mu,
      `$1InstallerUrl: ${url}`,
      "InstallerUrl",
    ),
    /^(\s*)InstallerSha256: [0-9a-f]{64}$/mu,
    `$1InstallerSha256: ${sha256}`,
    "InstallerSha256",
  );
  const scoop = JSON.parse(readFileSync(templates.scoop, "utf8"));

  if (!scoop.architecture?.["64bit"]) {
    throw new Error("scoop template is missing architecture.64bit");
  }

  scoop.version = clean;
  scoop.architecture["64bit"].url = url;
  scoop.architecture["64bit"].hash = sha256;

  return [
    { name: basename(templates.homebrew), content: homebrew },
    { name: basename(templates.winget), content: winget },
    { name: basename(templates.scoop), content: `${JSON.stringify(scoop, null, 2)}\n` },
  ];
}

function options(argv) {
  const parsed = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (token === "--verify") {
      parsed.verify = argv[index + 1] ?? "";
      index += 1;
    } else if (token.startsWith("--")) {
      parsed[token.slice(2)] = argv[index + 1] ?? "";
      index += 1;
    }
  }

  return parsed;
}

function main(argv) {
  const args = options(argv);

  if (!args.dist || !args.version) {
    throw new Error("usage: render.mjs --dist <dir> --version <vX.Y.Z> [--out <dir> | --verify <dir>]");
  }

  const rendered = renderManifests({ dist: args.dist, version: args.version });

  if (args.verify) {
    for (const entry of rendered) {
      const file = join(args.verify, entry.name);

      if (!existsSync(file) || readFileSync(file, "utf8") !== entry.content) {
        process.stderr.write(`distribution manifest mismatch: ${entry.name}\n`);
        process.exitCode = 1;

        return;
      }
    }

    return;
  }

  const out = args.out ?? join(args.dist, "manifests");

  mkdirSync(out, { recursive: true });

  for (const entry of rendered) {
    writeFileSync(join(out, entry.name), entry.content);
  }

  process.stdout.write(`rendered ${rendered.length} distribution manifests into ${out}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
