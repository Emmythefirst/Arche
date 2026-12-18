/**
 * Who can act as an account's owner. The first owner is the account's rule 0.
 * A backup is a rule of its own, holding another signer (a second passkey), so
 * either can act alone and the account survives losing one. Both are owner
 * rules: a backup is a full owner, not a helper.
 */
import { addOwnerRule, removeRule } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { ownerCall } from "./owner.ts";
import type { OwnerAuthority } from "./owner.ts";
import { passkeySigner } from "./passkey.ts";
import { delegatedSigner } from "./smart-account.ts";

/** Adds a passkey as another owner. Returns the new rule's id. */
export async function* addBackupFlow(
  deployment: Deployment,
  name: string,
  publicKey: Uint8Array,
  source: string,
  authorizer: OwnerAuthority,
) {
  const { account, webauthnVerifier } = deployment.contracts;
  const added = yield* ownerCall(account.id, source, addOwnerRule(account.id, name, passkeySigner(webauthnVerifier!.id, publicKey)), authorizer);
  return { ruleId: (added.result as { id: number }).id, tx: added.hash };
}

/** Adds a Stellar wallet as another owner. It signs its own transactions, so it pays its own fees. */
export async function* addWalletBackupFlow(
  deployment: Deployment,
  name: string,
  address: string,
  source: string,
  authority: OwnerAuthority,
) {
  const account = deployment.contracts.account.id;
  const added = yield* ownerCall(account, source, addOwnerRule(account, name, delegatedSigner(address)), authority);
  return { ruleId: (added.result as { id: number }).id, tx: added.hash };
}

/** Removes an owner rule. The caller must make sure another one remains. */
export function removeOwnerFlow(deployment: Deployment, ruleId: number, source: string, authorizer: OwnerAuthority) {
  const account = deployment.contracts.account.id;
  return ownerCall(account, source, removeRule(account, ruleId), authorizer);
}
