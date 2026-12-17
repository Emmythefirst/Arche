import { Address } from "@stellar/stellar-sdk";
import type { Keypair } from "@stellar/stellar-sdk";
import { transfer } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { invoke, read } from "./invoke.ts";

/** The USDC an address holds, in the smallest unit. */
export async function usdcHeld(deployment: Deployment, holder: string, reader: string): Promise<bigint> {
  const balance = { contract: deployment.usdc, method: "balance", args: [new Address(holder).toScVal()] };
  return (await read(reader, balance)) as bigint;
}

/** Tops the smart account up to `target` from the owner's own USDC. */
export async function topUp(deployment: Deployment, owner: Keypair, target: bigint): Promise<void> {
  const account = deployment.contracts.account.id;
  const missing = target - (await usdcHeld(deployment, account, owner.publicKey()));
  if (missing > 0n) await invoke(transfer(deployment.usdc, owner.publicKey(), account, missing), { source: owner });
}
