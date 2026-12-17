import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fromRoot } from "./root.ts";

const path = () => fromRoot("deployments", "testnet.json");

export interface Contract {
  id: string;
  wasmHash: string;
  /** The transaction that created it. */
  tx: string;
}

export interface Deployment {
  network: "testnet";
  usdc: string;
  contracts: {
    ed25519Verifier: Contract;
    spendingLimitPolicy: Contract;
    txMaxPolicy: Contract;
    recipientAllowlistPolicy: Contract;
    oneTimePaymentPolicy: Contract;
    account: Contract & { owner: string; fundingTx: string };
  };
  /** Transaction hashes and results recorded by the check scripts. */
  evidence?: {
    mandates?: Record<string, unknown>;
    approvals?: Record<string, unknown>;
    demo?: Record<string, unknown>;
  };
}

export function readDeployment(): Deployment | undefined {
  return existsSync(path()) ? (JSON.parse(readFileSync(path(), "utf8")) as Deployment) : undefined;
}

export function requireDeployment(): Deployment {
  const deployment = readDeployment();
  if (!deployment) throw new Error("No deployment found. Run `pnpm deploy:testnet` first.");
  return deployment;
}

export function writeDeployment(deployment: Deployment): void {
  writeFileSync(path(), JSON.stringify(deployment, null, 2) + "\n");
}
