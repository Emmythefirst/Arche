/**
 * Who can act as an account's owner. The first owner is the account's rule 0.
 * A backup is a rule of its own, holding another signer (a second passkey), so
 * either can act alone and the account survives losing one. Both are owner
 * rules: a backup is a full owner, not a helper.
 */
import { addOwnerRule, removeRule } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { ownerCall } from "./owner.ts";
import type { OwnerAuthorizer } from "./owner.ts";
import { passkeySigner } from "./passkey.ts";

/** Adds a passkey as another owner. Returns the new rule's id. */
export async function* addBackupFlow(
  deployment: Deployment,
  name: string,
  publicKey: Uint8Array,
  source: string,
  authorizer: OwnerAuthorizer,
) {
  const { account, webauthnVerifier } = deployment.contracts;
  const added = yield* ownerCall(account.id, source, addOwnerRule(account.id, name, passkeySigner(webauthnVerifier!.id, publicKey)), authorizer);
  return { ruleId: (added.result as { id: number }).id, tx: added.hash };
}

/** Removes an owner rule. The caller must make sure another one remains. */
export function removeOwnerFlow(deployment: Deployment, ruleId: number, source: string, authorizer: OwnerAuthorizer) {
  const account = deployment.contracts.account.id;
  return ownerCall(account, source, removeRule(account, ruleId), authorizer);
}
