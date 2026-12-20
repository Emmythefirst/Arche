import "server-only";
import { keyFromEnv, readDeployment } from "@arche/core";
import type { Deployment } from "@arche/core";
import { demoKeyFor } from "@arche/backend/assistant-key";
import { indexPayments } from "@arche/backend/indexer";
import { loadRegistry } from "@arche/backend/registry";
import { openStore } from "@arche/backend/store";
import type { Store } from "@arche/backend/store";
import { shortAddress } from "@arche/backend/format";
import { connectionNames } from "./oauth";

// Kept on globalThis so that reloading in development does not reopen them.
const shared = globalThis as unknown as {
  arche?: { store: Store; indexedAt: Map<string, number>; indexing: Map<string, Promise<void> | undefined> };
};
const state = () => (shared.arche ??= { store: openStore(), indexedAt: new Map(), indexing: new Map() });

export const store = (): Store => state().store;
export const registry = () => loadRegistry();

export function deployment(): Deployment | undefined {
  return readDeployment();
}

/** Reads new payments from testnet, for one account, at most once every few seconds. */
export async function refreshPayments(current: Deployment): Promise<void> {
  const shared = state();
  const account = current.contracts.account.id;
  if (Date.now() - (shared.indexedAt.get(account) ?? 0) < 6_000) return shared.indexing.get(account);
  shared.indexedAt.set(account, Date.now());
  const reading = indexPayments(current, shared.store).then(
    () => undefined,
    (error: unknown) => {
      // Stale receipts are better than none. The next request tries again.
      console.error("Could not read new payments:", error);
      shared.indexedAt.set(account, 0);
    },
  );
  shared.indexing.set(account, reading);
  return reading;
}

/** The address in `name`'s key in .env, when there is one. */
export function addressFromEnv(name: "AGENT_SECRET" | "OWNER_SECRET"): string | undefined {
  try {
    return keyFromEnv(name).publicKey();
  } catch {
    return undefined;
  }
}

/** True for the app's own account, the one in deployments/testnet.json. */
export const isOwnAccount = (account: string): boolean => readDeployment()?.contracts.account.id === account;

/** The scripted agent's key for one account, when this server has an agent key. */
export function demoAgent(account: string): ReturnType<typeof keyFromEnv> | undefined {
  try {
    return demoKeyFor(keyFromEnv("AGENT_SECRET"), readDeployment()?.contracts.account.id ?? "", account);
  } catch {
    return undefined;
  }
}

/** Our scripted agent is "Atlas", an assistant goes by its client, others by address. */
export function agentName(publicKey: string | null, account: string): string {
  if (publicKey && publicKey === demoAgent(account)?.publicKey()) return "Atlas";
  const connected = publicKey ? connectionNames(account).get(publicKey) : undefined;
  if (connected) return connected;
  return publicKey ? `Agent ${shortAddress(publicKey)}` : "The agent";
}

/**
 * Demo mode signs owner actions on this server with the testnet key in .env. It
 * is on only when asked for, and only when that key really is the owner.
 */
export function demoModeAvailable(current: Deployment): boolean {
  const owner = addressFromEnv("OWNER_SECRET");
  return process.env.ARCHE_DEMO_MODE === "1" && owner === current.contracts.account.owner;
}
