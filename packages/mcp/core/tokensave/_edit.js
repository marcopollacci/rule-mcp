/**
 * @module core/tokensave/edit
 *
 * The edit adapter prefers TokenSave for existing files. A direct write is
 * allowed before any TokenSave edit can have occurred.
 *
 * TokenSave can edit an existing file (`str_replace`) but cannot create one, so
 * a new file always takes the fallback path. The adapter decides only *how* the
 * bytes land; the caller keeps the containment check and the receipt, which is
 * the contract `rule_tool_apply` exists to enforce.
 *
 * @see module:core/tokensave/client - the async CLI call
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { relative, sep } from "node:path";

import { callTool } from "./_client.js";
import { probeFilesystem } from "./_probe.js";

/** Project-relative, forward-slash path for the TokenSave tools. */
function relativeTo(projectDir, absolutePath) {
  return relative(projectDir, absolutePath).split(sep).join("/");
}

/** The fallback write. */
function defaultWrite(absolutePath, content) {
  writeFileSync(absolutePath, content, "utf8");
}

/**
 * Write `content` to `absolutePath`, preferring the TokenSave edit primitive.
 *
 * @param {string|null} projectDir - Project root; a null root always falls back
 * @param {string} absolutePath - Destination, already contained by the caller
 * @param {string} content - The new file content
 * @param {{ probe?: Function, client?: Function, write?: Function }} [options]
 * @returns {Promise<{ changed: boolean, source: "tokensave" | "javascript" }>}
 */
export async function applyEdit(projectDir, absolutePath, content, { probe = probeFilesystem, client = callTool, write = defaultWrite } = {}) {
  if (!projectDir || !probe(projectDir).available || !existsSync(absolutePath)) {
    write(absolutePath, content);

    return { changed: true, source: "javascript" };
  }

  const oldContent = readFileSync(absolutePath, "utf8");

  if (oldContent === content) {
    return { changed: false, source: "tokensave" };
  }

  const result = await client("str_replace", { path: relativeTo(projectDir, absolutePath), old_str: oldContent, new_str: content, project_root: projectDir }, { projectDir });

  if (result.ok && result.value?.ok === true && readFileSync(absolutePath, "utf8") === content) {
    return { changed: true, source: "tokensave" };
  }

  // These failures occur before the edit tool can run. Check the original bytes
  // again before falling back, since the subprocess ran asynchronously.
  if ((result.kind === "unsupported" || result.code === "ENOENT") && readFileSync(absolutePath, "utf8") === oldContent) {
    write(absolutePath, content);

    return { changed: true, source: "javascript" };
  }

  throw new Error(result.error || result.value?.message || "TokenSave did not confirm the requested file content");
}
