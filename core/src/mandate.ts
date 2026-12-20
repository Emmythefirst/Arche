/**
 * A mandate is one context rule on the owner's account: an agent key that may
 * pay USDC to listed recipients, up to a budget and a per-payment maximum,
 * until it expires. All of it is enforced by contracts:
 *
 * - budget: OpenZeppelin's spending limit policy, with a period longer than the
 *   mandate so that it never refills
 * - per-payment maximum and recipients: Arche's two policies
 * - expiry: the rule's `valid_until`
 */
import { Address, xdr } from "@stellar/stellar-sdk";
import type { Keypair } from "@stellar/stellar-sdk";
import { addTokenRule, allowlistParams, removeRule, spendingLimitParams, txMaxParams } from "./calls.ts";
import { ownerCall, runFlow } from "./owner.ts";
import type { OwnerAuthority, OwnerFlow } from "./owner.ts";
import type { Deployment } from "./deployments.ts";
import type { Invocation, Sent } from "./invoke.ts";
import { rpcServer } from "./network.ts";
import { rentPayment } from "./rent.ts";
import type { RuleSigner } from "./smart-account.ts";

/** A day, at about five seconds a ledger: how often a renewing budget refills. */
export const DAY_LEDGERS = 17_280;

export interface MandateTerms {
  /** At most 20 bytes. */
  name: string;
  agentPublicKey: Uint8Array;
  budget: bigint;
  maxPayment: bigint;
  /** 1 to 20 addresses. */
  recipients: string[];
  durationLedgers: number;
  /**
   * For a budget that renews: `budget` is then the most that can be spent inside any window this many ledgers long,
   * not over the whole mandate. Money comes back one window after it was spent. Left out, the budget never refills.
   */
  periodLedgers?: number;
}

export function mandateRule(deployment: Deployment, terms: MandateTerms, currentLedger: number): Invocation {
  const { account, ed25519Verifier, spendingLimitPolicy, txMaxPolicy, recipientAllowlistPolicy } =
    deployment.contracts;
  return addTokenRule(account.id, {
    token: deployment.usdc,
    name: terms.name,
    validUntil: currentLedger + terms.durationLedgers,
    verifier: ed25519Verifier.id,
    signerPublicKey: terms.agentPublicKey,
    policies: [
      {
        address: spendingLimitPolicy.id,
        // A window longer than the mandate never lets anything back: one budget for the whole of it.
        params: spendingLimitParams(terms.budget, terms.periodLedgers ?? terms.durationLedgers + 1),
      },
      { address: txMaxPolicy.id, params: txMaxParams(terms.maxPayment) },
      { address: recipientAllowlistPolicy.id, params: allowlistParams(terms.recipients) },
    ],
  });
}

/** Signs for the account as an agent, under one mandate or approval. */
export function ruleSigner(deployment: Deployment, key: Keypair, ruleId: number): RuleSigner {
  const { account, ed25519Verifier } = deployment.contracts;
  return { account: account.id, verifier: ed25519Verifier.id, key, ruleId };
}

/** Reads of everything a payment under the rule will load. */
function mandateReads(deployment: Deployment, ruleId: number): Invocation[] {
  const { account, spendingLimitPolicy, txMaxPolicy, recipientAllowlistPolicy } = deployment.contracts;
  const id = xdr.ScVal.scvU32(ruleId);
  const owner = new Address(account.id).toScVal();
  return [
    { contract: account.id, method: "get_context_rule", args: [id] },
    { contract: spendingLimitPolicy.id, method: "get_spending_limit_data", args: [id, owner] },
    { contract: txMaxPolicy.id, method: "get_max_amount", args: [id, owner] },
    { contract: recipientAllowlistPolicy.id, method: "get_recipients", args: [id, owner] },
  ];
}

/** Adds the rule, then pays its storage rent. Two transactions, both the owner's. */
export async function* createMandateFlow(
  deployment: Deployment,
  terms: MandateTerms,
  owner: string,
  authorizer?: OwnerAuthority,
) {
  const { sequence } = await rpcServer.getLatestLedger();
  const account = deployment.contracts.account.id;
  const added = yield* ownerCall(account, owner, mandateRule(deployment, terms, sequence), authorizer);
  const { id } = added.result as { id: number };
  const rent: Sent = yield await rentPayment(mandateReads(deployment, id), terms.durationLedgers, owner);
  return { ruleId: id, validUntil: sequence + terms.durationLedgers, tx: added.hash, rentTx: rent.hash };
}

export function createMandate(deployment: Deployment, terms: MandateTerms, owner: Keypair) {
  return runFlow(createMandateFlow(deployment, terms, owner.publicKey()), owner);
}

/** Removes the rule. The owner does this when the task is done or called off. */
export function endMandateFlow(
  deployment: Deployment,
  ruleId: number,
  owner: string,
  authorizer?: OwnerAuthority,
): OwnerFlow<Sent> {
  const account = deployment.contracts.account.id;
  return ownerCall(account, owner, removeRule(account, ruleId), authorizer);
}

export function endMandate(deployment: Deployment, ruleId: number, owner: Keypair) {
  return runFlow(endMandateFlow(deployment, ruleId, owner.publicKey()), owner);
}
