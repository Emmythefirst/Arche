/** Pausing every agent and freezing one: reading the switches and working them. */
import { freeze, pause, unfreeze, unpause } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { read } from "./invoke.ts";
import { ownerCall } from "./owner.ts";
import type { OwnerAuthorizer } from "./owner.ts";
import { externalSigner } from "./smart-account.ts";

export async function readPaused(deployment: Deployment, reader: string): Promise<boolean> {
  const account = deployment.contracts.account.id;
  return (await read(reader, { contract: account, method: "is_paused", args: [] })) as boolean;
}

export async function readFrozen(deployment: Deployment, agentPublicKey: Uint8Array, reader: string): Promise<boolean> {
  const { account, ed25519Verifier } = deployment.contracts;
  const signer = externalSigner(ed25519Verifier.id, agentPublicKey);
  return (await read(reader, { contract: account.id, method: "is_frozen", args: [signer] })) as boolean;
}

export function pauseFlow(deployment: Deployment, paused: boolean, owner: string, authorizer?: OwnerAuthorizer) {
  const account = deployment.contracts.account.id;
  return ownerCall(account, owner, paused ? pause(account) : unpause(account), authorizer);
}

export function freezeFlow(
  deployment: Deployment,
  agentPublicKey: Uint8Array,
  frozen: boolean,
  owner: string,
  authorizer?: OwnerAuthorizer,
) {
  const { account, ed25519Verifier } = deployment.contracts;
  const change = frozen ? freeze : unfreeze;
  return ownerCall(account.id, owner, change(account.id, ed25519Verifier.id, agentPublicKey), authorizer);
}
