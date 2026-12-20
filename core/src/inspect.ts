/** What the contracts say about the account's rules right now. Reads only. */
import { Address, StrKey, xdr } from "@stellar/stellar-sdk";
import type { Deployment } from "./deployments.ts";
import { Rejected, read } from "./invoke.ts";
import { rpcServer } from "./network.ts";

const RULE_NOT_FOUND = 3000;

export interface LiveRule {
  /** The last ledger it can be used in. Null if it never expires. */
  validUntil: number | null;
  /** Counted by the spending limit; null for a rule without one. */
  spent: bigint | null;
  /**
   * What still counts inside the limit's window. The contract only drops old spends when the next payment comes, so
   * its own total (`spent`) is too high once a renewing budget has refilled.
   */
  recent?: bigint | null;
  /** For an approval, whether it has paid; null otherwise. */
  used: boolean | null;
}

/** The spends still counting `latest`, by the contract's own rule: a spend drops out `period` ledgers after it. */
export const spentInWindow = (history: { amount: bigint; ledger_sequence: number }[], period: number, latest: number): bigint =>
  history.reduce((total, entry) => (entry.ledger_sequence > latest - period ? total + entry.amount : total), 0n);

/** Null when the rule no longer exists. */
export async function readRule(deployment: Deployment, ruleId: number, reader: string, latest?: number): Promise<LiveRule | null> {
  const { account, spendingLimitPolicy, oneTimePaymentPolicy } = deployment.contracts;
  const id = xdr.ScVal.scvU32(ruleId);
  const owner = new Address(account.id).toScVal();

  let rule: { valid_until?: number | null; policies: string[] };
  try {
    rule = (await read(reader, { contract: account.id, method: "get_context_rule", args: [id] })) as typeof rule;
  } catch (error) {
    if (error instanceof Rejected && error.code === RULE_NOT_FOUND) return null;
    throw error;
  }

  const query = async (policy: string, method: string) =>
    rule.policies.includes(policy) ? read(reader, { contract: policy, method, args: [id, owner] }) : null;
  const [limit, approval] = (await Promise.all([
    query(spendingLimitPolicy.id, "get_spending_limit_data"),
    query(oneTimePaymentPolicy.id, "get_approval"),
  ])) as [
    { cached_total_spent: bigint; period_ledgers: number; spending_history: { amount: bigint; ledger_sequence: number }[] } | null,
    { used: boolean } | null,
  ];
  const now = latest ?? (await rpcServer.getLatestLedger()).sequence;

  return {
    validUntil: rule.valid_until ?? null,
    spent: limit?.cached_total_spent ?? null,
    recent: limit ? spentInWindow(limit.spending_history, limit.period_ledgers, now) : null,
    used: approval?.used ?? null,
  };
}

/** How many rules the account has, the owner's included. */
export async function readRuleCount(deployment: Deployment, reader: string): Promise<number> {
  const account = deployment.contracts.account.id;
  return (await read(reader, { contract: account, method: "get_context_rules_count", args: [] })) as number;
}

export function isAddress(value: string): boolean {
  return StrKey.isValidEd25519PublicKey(value) || StrKey.isValidContract(value);
}

export function publicKeyBytes(address: string): Uint8Array {
  return StrKey.decodeEd25519PublicKey(address);
}
