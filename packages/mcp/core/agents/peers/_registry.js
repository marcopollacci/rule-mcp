/**
 * @module core/agents/peers/registry
 *
 * The host id to adapter map. One adapter per host, validated at registration,
 * and no fallback that invents a channel: a host with no adapter resolves to
 * nothing, and the caller answers with {@link module:core/agents/peers/contract}
 * `unsupportedFor`, which names the outbox.
 */

import { adapterProblems } from "./_contract.js";

/**
 * Build the registry from the adapters this build ships.
 *
 * Registration refuses a broken adapter instead of failing later, on a call a
 * person is waiting for.
 *
 * @param {{ adapters?: object[] }} [options]
 * @returns {{ get: (host: string) => object|null, hosts: () => string[] }}
 */
export function createAdapterRegistry({ adapters = [] } = {}) {
  const byHost = new Map();

  for (const adapter of adapters) {
    const problems = adapterProblems(adapter);

    if (problems.length > 0) {
      throw new Error(`invalid adapter: ${problems.join("; ")}`);
    }

    byHost.set(adapter.host.toLowerCase(), adapter);
  }

  return {
    get(host) {
      return byHost.get(String(host ?? "").toLowerCase()) ?? null;
    },
    hosts() {
      return [...byHost.keys()].sort();
    },
  };
}

/**
 * The adapter for one host, or null when this build has none.
 *
 * @param {{ get: (host: string) => object|null }} registry
 * @param {string} host
 * @returns {object|null}
 */
export function adapterFor(registry, host) {
  return registry.get(host);
}
