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
import type { Deployment } from "./deployments.ts";
import { invoke } from "./invoke.ts";
import type { Invocation } from "./invoke.ts";
import { rpcServer } from "./network.ts";
import { prepayRent } from "./rent.ts";
import type { RuleSigner } from "./smart-account.ts";

export interface MandateTerms {
  /** At most 20 bytes. */
  name: string;
  agentPublicKey: Uint8Array;
  budget: bigint;
  maxPayment: bigint;
  /** 1 to 20 addresses. */
  recipients: string[];
  durationLedgers: number;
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
        params: spendingLimitParams(terms.budget, terms.durationLedgers + 1),
      },
      { address: txMaxPolicy.id, params: txMaxParams(terms.maxPayment) },
      { address: recipientAllowlistPolicy.id, params: allowlistParams(terms.recipients) },
    ],
  });
}

/** Signs for the account under the owner rule, which can do anything. */
export function ownerSigner(deployment: Deployment, owner: Keypair): RuleSigner {
  return ruleSigner(deployment, owner, 0);
}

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
export async function createMandate(deployment: Deployment, terms: MandateTerms, owner: Keypair) {
  const { sequence } = await rpcServer.getLatestLedger();
  const sent = await invoke(mandateRule(deployment, terms, sequence), {
    source: owner,
    smartAccount: ownerSigner(deployment, owner),
  });
  const { id } = sent.result as { id: number };
  const rentTx = await prepayRent(mandateReads(deployment, id), terms.durationLedgers, owner);
  return { ruleId: id, validUntil: sequence + terms.durationLedgers, tx: sent.hash, rentTx };
}

/** Removes the rule. The owner does this when the task is done or called off. */
export function endMandate(deployment: Deployment, ruleId: number, owner: Keypair) {
  return invoke(removeRule(deployment.contracts.account.id, ruleId), {
    source: owner,
    smartAccount: ownerSigner(deployment, owner),
  });
}
