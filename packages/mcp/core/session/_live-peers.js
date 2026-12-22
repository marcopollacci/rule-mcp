/** @module core/session/live-peers - persona selection binds a native session to a live MCP connection. */
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { projectKey } from "rule-mcp-shared";
import { readSessionPersonaRecord } from "../directive/_session-persona.js";
import { sessionFolder } from "./_identity.js";
import { livePeerDirectory, livePeerRecords, writeLivePeer } from "./_live-peer-files.js";
import { processIdentity as identityOf } from "./_process-identity.js";
import { readTurn, turnState } from "./_turns.js";

/** Register native sessions on one connection; closing it removes only its own records. */
export function createPeerConnection({ pid = process.pid, processIdentity = identityOf } = {}) {
  const connectionId = randomUUID();
  const files = new Set();
  let closed = false;

  return {
    register({ projectDir, sessionId, host }) {
      if (closed || typeof sessionId !== "string" || !sessionId.trim() || typeof host !== "string" || !host.trim()) {
        return false;
      }

      const folder = sessionFolder(projectDir);
      const persona = readSessionPersonaRecord(folder, sessionId);
      const identity = processIdentity(pid);

      if (!persona || identity === null) {
        return false;
      }

      const file = join(livePeerDirectory(folder), `${projectKey(`${host}:${sessionId}`)}-${connectionId}.json`);

      writeLivePeer(file, { projectDir: folder, sessionId, host, pid, identity, connectionId, registeredAt: Date.now() });
      files.add(file);

      return true;
    },
    close() {
      closed = true;

      for (const file of files) {
        rmSync(file, { force: true });
      }

      files.clear();
    },
  };
}

/** List impersonated peers whose connection process is still the same live process. */
export function listLivePeers(projectDir, { processIdentity = identityOf, host } = {}) {
  const folder = sessionFolder(projectDir);
  const identities = new Map();
  const peers = new Map();

  for (const record of livePeerRecords(folder)) {
    if (record?.projectDir !== folder || typeof record.sessionId !== "string" || !record.sessionId || typeof record.host !== "string" || (host && record.host !== host)) {
      continue;
    }

    const persona = readSessionPersonaRecord(folder, record.sessionId);
    const turn = readTurn(folder, record.sessionId);

    if (!persona || turn?.state === "ended" || typeof record.identity !== "string") {
      continue;
    }

    if (!identities.has(record.pid)) {
      identities.set(record.pid, processIdentity(record.pid));
    }

    if (identities.get(record.pid) !== record.identity) {
      continue;
    }

    const key = `${record.host}:${record.sessionId}`;
    const previous = peers.get(key);

    if (!previous || record.registeredAt > previous.registeredAt) {
      peers.set(key, { ...record, role: persona.role, mode: persona.mode, state: turnState(turn).state, proof: "mcp-connection" });
    }
  }

  return [...peers.values()].sort((a, b) => a.host.localeCompare(b.host) || a.sessionId.localeCompare(b.sessionId));
}
