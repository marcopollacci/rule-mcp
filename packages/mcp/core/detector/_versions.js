/** The majors a project runs on, for the rules that ask for something an older one lacks. */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** The packages whose version a rule can depend on. */
const PACKAGES = { angular: "@angular/core", typescript: "typescript" };

/** The first number of one alternative; a protocol such as `catalog:` has none. */
const LEADING_MAJOR = /^\s*(?:workspace:|npm:@?[^@\s]+@)?[\s^~>=v]*(\d+)/;

/** @param {string} path @returns {string} the file, or "" when it cannot be read */
function textOf(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

/** @param {string} directory @returns {object} the manifest there, or an empty one */
function manifestIn(directory) {
  try {
    return JSON.parse(textOf(join(directory, "package.json"))) ?? {};
  } catch {
    return {};
  }
}

/**
 * The lowest major of a range. One alternative that names none, such as `<16`,
 * leaves the whole range unknown.
 *
 * @param {unknown} range
 * @returns {number|undefined}
 */
function majorOf(range) {
  const majors = String(range ?? "")
    .split("||")
    .map((alternative) => Number(LEADING_MAJOR.exec(alternative)?.[1]));

  return majors.some(Number.isNaN) ? undefined : Math.min(...majors);
}

/** The major one directory gives a package: what it declares, else what it installed. */
function packageMajor(directory, manifest, name) {
  const range = manifest.dependencies?.[name] ?? manifest.devDependencies?.[name] ?? manifest.peerDependencies?.[name];

  return range === undefined ? undefined : (majorOf(range) ?? majorOf(manifestIn(join(directory, "node_modules", name)).version));
}

/** The Node major one directory gives: what it supports first, what it develops on second. */
function nodeMajor(directory, manifest) {
  return majorOf(manifest.engines?.node) ?? majorOf(textOf(join(directory, ".nvmrc"))) ?? majorOf(textOf(join(directory, ".node-version")));
}

/** Fill the versions still unknown from `start` up to the filesystem root. */
function readAbove(start, versions) {
  for (let directory = start, previous; directory !== previous; previous = directory, directory = dirname(directory)) {
    const manifest = manifestIn(directory);

    for (const [key, name] of Object.entries(PACKAGES)) {
      versions[key] ??= packageMajor(directory, manifest, name);
    }

    versions.node ??= nodeMajor(directory, manifest);
  }
}

/**
 * The lowest major of each runtime the project allows. One that nothing states
 * is left out: an unknown version never excuses a file from a rule.
 *
 * The package that owns the file wins, so a workspace can hold two majors.
 *
 * @param {{ projectDir?: string, fileName?: string }} [location]
 * @returns {{ angular?: number, typescript?: number, node?: number }}
 */
export function projectVersions({ projectDir = ".", fileName = "" } = {}) {
  const root = resolve(projectDir);
  const versions = {};

  readAbove(dirname(resolve(root, fileName || "package.json")), versions);
  readAbove(root, versions);

  return Object.fromEntries(Object.entries(versions).filter(([, major]) => major !== undefined));
}
