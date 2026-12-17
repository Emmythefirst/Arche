import "server-only";
import { keyFromEnv, readDeployment } from "@arche/core";
import type { Deployment } from "@arche/core";
import { indexPayments } from "@arche/backend/indexer";
import { loadRegistry } from "@arche/backend/registry";
import { openStore } from "@arche/backend/store";
import type { Store } from "@arche/backend/store";

// Kept on globalThis so that reloading in development does not reopen them.
const shared = globalThis as unknown as { arche?: { store: Store; indexedAt: number; indexing?: Promise<void> } };

export function store(): Store {
  shared.arche ??= { store: openStore(), indexedAt: 0 };
  return shared.arche.store;
}

export function deployment(): Deployment | undefined {
  return readDeployment();
}

export const registry = () => loadRegistry();

/** Reads new payments from testnet, at most once every few seconds. */
export async function refreshPayments(current: Deployment): Promise<void> {
  const state = (shared.arche ??= { store: openStore(), indexedAt: 0 });
  if (Date.now() - state.indexedAt < 8_000) return state.indexing;
  state.indexedAt = Date.now();
  state.indexing = indexPayments(current, state.store).then(
    () => undefined,
    (error: unknown) => {
      // Stale receipts are better than no page. The next request tries again.
      console.error("Could not read new payments:", error);
      state.indexedAt = 0;
    },
  );
  return state.indexing;
}

/** The address in `name`'s key in .env, when there is one. */
export function addressFromEnv(name: "AGENT_SECRET" | "OWNER_SECRET"): string | undefined {
  try {
    return keyFromEnv(name).publicKey();
  } catch {
    return undefined;
  }
}

/**
 * Demo mode signs owner actions on this server with the testnet key in .env. It
 * is on only when asked for, and only when that key really is the owner.
 */
export function demoModeAvailable(current: Deployment): boolean {
  const owner = addressFromEnv("OWNER_SECRET");
  return process.env.ARCHE_DEMO_MODE === "1" && owner === current.contracts.account.owner;
}
