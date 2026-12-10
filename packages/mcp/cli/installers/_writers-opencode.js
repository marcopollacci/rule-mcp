/**
 * @module cli/installers/writers-opencode
 *
 * opencode's JSON dialect, as its MCP page documents it for v2: servers live
 * under `mcp.servers`, `command` is one array that already holds the arguments,
 * environment variables live under `environment`, and a server is kept but not
 * connected with `disabled`, never with an `enabled` field.
 *
 * `mcpServers`, a separate `args` key and an `enabled` field are not read by
 * opencode at all, and its schema is `additionalProperties: false`, so one stale
 * key makes the whole config fail to load. A flat entry directly under `mcp` is
 * migrated on the next write into `mcp.servers.<name>`, so nothing is left in the
 * shape v2 rejects.
 *
 * @see https://opencode.ai/docs/mcp-servers - the V2 shape, read 2026-12-08
 */

import { serverName } from "./_paths.js";
import { parseJson, toJson } from "./_writers-json.js";

/** The shared config, translated into opencode's own shape. */
const opencodeServerConfig = (config) => {
  if (config.url) {
    return {
      type: "remote",
      url: config.url,
      ...(config.headers && { headers: config.headers }),
      // A bearer header is a credential, so OAuth discovery would be the wrong path.
      oauth: false,
    };
  }

  return {
    type: "local",
    command: [config.command, ...(config.args ?? [])],
    ...(config.env && { environment: config.env }),
  };
};

/**
 * The options an upstream write keeps for the user, per transport. Anything
 * opencode does not accept is dropped rather than carried.
 */
const carriedOptions = (entry, config) => {
  const keys = config.url ? ["oauth", "timeout", "disabled"] : ["cwd", "timeout", "disabled"];

  if (entry === null || typeof entry !== "object") {
    return {};
  }

  return Object.fromEntries(keys.filter((key) => key in entry).map((key) => [key, entry[key]]));
};

/** The server this writer finds in either shape, so a migration can read both. */
const serversOf = (json) => json?.mcp?.[serverName] ?? json?.mcp?.servers?.[serverName] ?? null;

/**
 * Move every legacy `mcp.<name>` entry into `mcp.servers`, the shape v2 reads.
 *
 * A flat file holds its entries directly under `mcp`, and v2 rejects what it does
 * not know, so a left-behind user server breaks the whole config. Migrating them
 * verbatim keeps the user's own servers working and touches no field.
 */
const migrate = (mcp) => {
  const servers = { ...mcp.servers };

  for (const [name, entry] of Object.entries(mcp)) {
    if (name !== "servers") {
      servers[name] = entry;
    }
  }

  return { servers };
};

/**
 * Upsert the server into opencode's global config, registering the instruction
 * file opencode only reads when `instructions` names it.
 */
const upsertOpencode = (current, config, instructionPath) => {
  const json = current.trim() ? parseJson(current) : { $schema: "https://opencode.ai/config.json" };

  if (json === null) {
    return null;
  }

  const previous = serversOf(json);
  const { servers } = migrate(json.mcp ?? {});

  servers[serverName] = { ...opencodeServerConfig(config), ...carriedOptions(previous, config) };
  json.mcp = { servers };

  const list = json.instructions === undefined || Array.isArray(json.instructions);

  if (instructionPath && list && !json.instructions?.includes(instructionPath)) {
    json.instructions = [...(json.instructions ?? []), instructionPath];
  }

  return toJson(json);
};

/** Remove the server from either shape and its instruction registration. */
const removeOpencode = (current, instructionPath) => {
  if (!current.trim()) {
    return current;
  }

  const json = parseJson(current);

  if (json === null) {
    return null;
  }

  if (json.mcp) {
    const { servers } = migrate(json.mcp);

    delete servers[serverName];

    if (Object.keys(servers).length === 0) {
      delete json.mcp;
    } else {
      json.mcp = { servers };
    }
  }

  if (instructionPath && Array.isArray(json.instructions)) {
    json.instructions = json.instructions.filter((entry) => entry !== instructionPath);

    if (json.instructions.length === 0) {
      delete json.instructions;
    }
  }

  return Object.keys(json).length > 0 ? toJson(json) : "";
};

export { opencodeServerConfig, upsertOpencode, removeOpencode };
