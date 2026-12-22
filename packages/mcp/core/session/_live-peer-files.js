/** @module core/session/live-peer-files - connection records stay outside the repository. */
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { projectKey } from "rule-mcp-shared";
import { getRuntimePaths } from "../../cli/paths/index.js";
import { sessionFolder } from "./_identity.js";

/** The live-peer directory for one exact folder. */
export function livePeerDirectory(projectDir) {
  return join(getRuntimePaths().stateDir, "peers", projectKey(sessionFolder(projectDir)));
}

/** Write one complete connection record without exposing a partial JSON file. */
export function writeLivePeer(file, record) {
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(record), { encoding: "utf8", mode: 0o600 });
  renameSync(`${file}.tmp`, file);
}

/** Read valid JSON records; a missing directory or a concurrent close is empty. */
export function livePeerRecords(projectDir) {
  const dir = livePeerDirectory(projectDir);

  try {
    return readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .flatMap((name) => {
        try {
          return [JSON.parse(readFileSync(join(dir, name), "utf8"))];
        } catch {
          return [];
        }
      });
  } catch {
    return [];
  }
}
