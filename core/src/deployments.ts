import { existsSync, readFileSync, writeFileSync } from "node:fs";

const PATH = new URL("../../deployments/testnet.json", import.meta.url);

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
    account: Contract & { owner: string; agent: string; fundingTx: string };
  };
  /** Evidence produced by `pnpm gate1`. */
  gate1?: Record<string, unknown>;
}

export function readDeployment(): Deployment | undefined {
  return existsSync(PATH) ? (JSON.parse(readFileSync(PATH, "utf8")) as Deployment) : undefined;
}

export function requireDeployment(): Deployment {
  const deployment = readDeployment();
  if (!deployment) throw new Error("No deployment found. Run `pnpm deploy:testnet` first.");
  return deployment;
}

export function writeDeployment(deployment: Deployment): void {
  writeFileSync(PATH, JSON.stringify(deployment, null, 2) + "\n");
}
