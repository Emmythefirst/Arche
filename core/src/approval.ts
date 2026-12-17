/**
 * An approval is the owner's yes to one payment a mandate refused: a rule of
 * its own that pays that recipient that exact amount once, and lapses soon.
 * It does not draw on the mandate's budget.
 */
import { xdr } from "@stellar/stellar-sdk";
import type { Keypair } from "@stellar/stellar-sdk";
import { addTokenRule, oneTimeParams } from "./calls.ts";
import type { Deployment } from "./deployments.ts";
import { invoke } from "./invoke.ts";
import { ownerSigner } from "./mandate.ts";
import { rpcServer } from "./network.ts";
import { prepayRent } from "./rent.ts";

export interface ApprovalTerms {
  agentPublicKey: Uint8Array;
  recipient: string;
  amount: bigint;
  durationLedgers: number;
}

/** Adds the rule, then pays its storage rent. Two transactions, both the owner's. */
export async function createApproval(deployment: Deployment, terms: ApprovalTerms, owner: Keypair) {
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
  const sent = await invoke(rule, { source: owner, smartAccount: ownerSigner(deployment, owner) });
  const { id } = sent.result as { id: number };
  // The approval's own record is not topped up on reads, so only the rule needs it.
  const reads = [{ contract: account.id, method: "get_context_rule", args: [xdr.ScVal.scvU32(id)] }];
  await prepayRent(reads, terms.durationLedgers, owner);
  return { ruleId: id, validUntil, tx: sent.hash };
}
