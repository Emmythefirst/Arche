/**
 * An approval is the owner's yes to one payment a mandate refused: a rule of
 * its own that pays that recipient that exact amount once, and lapses soon.
 * It does not draw on the mandate's budget.
 */
import { xdr } from "@stellar/stellar-sdk";
import type { Keypair } from "@stellar/stellar-sdk";
import { addTokenRule, oneTimeParams } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { rpcServer } from "./network.ts";
import { ownerCall, runFlow } from "./owner.ts";
import type { OwnerAuthorizer } from "./owner.ts";
import { rentPayment } from "./rent.ts";

export interface ApprovalTerms {
  agentPublicKey: Uint8Array;
  recipient: string;
  amount: bigint;
  durationLedgers: number;
}

/** Adds the rule, then pays its storage rent. Two transactions, both the owner's. */
export async function* createApprovalFlow(
  deployment: Deployment,
  terms: ApprovalTerms,
  owner: string,
  authorizer?: OwnerAuthorizer,
) {
  const { account, ed25519Verifier, oneTimePaymentPolicy } = deployment.contracts;
  const validUntil = (await rpcServer.getLatestLedger()).sequence + terms.durationLedgers;
  const rule = addTokenRule(account.id, {
    token: deployment.usdc,
    name: "approval",
    validUntil,
    verifier: ed25519Verifier.id,
    signerPublicKey: terms.agentPublicKey,
    policies: [{ address: oneTimePaymentPolicy.id, params: oneTimeParams(terms.recipient, terms.amount) }],
  });
  const added = yield* ownerCall(account.id, owner, rule, authorizer);
  const { id } = added.result as { id: number };
  // The approval's own record is not topped up on reads, so only the rule needs it.
  const reads = [{ contract: account.id, method: "get_context_rule", args: [xdr.ScVal.scvU32(id)] }];
  yield await rentPayment(reads, terms.durationLedgers, owner);
  return { ruleId: id, validUntil, tx: added.hash };
}

export function createApproval(deployment: Deployment, terms: ApprovalTerms, owner: Keypair) {
  return runFlow(createApprovalFlow(deployment, terms, owner.publicKey()), owner);
}
