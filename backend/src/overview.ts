/**
 * The account as the owner sees it: each recorded mandate joined with what the
 * contracts say about it now, and what stops are in force.
 */
import { readFrozen, publicKeyBytes, readPaused, readRule, readRuleCount, rpcServer } from "@arche/core";
import type { Deployment, LiveRule } from "@arche/core";
import type { Closing, RuleRecord, Store } from "./store.ts";

export const SECONDS_PER_LEDGER = 5;

export type MandateStatus = "active" | "expired" | "used" | "done" | "ended";

export interface MandateView {
  rule: RuleRecord;
  status: MandateStatus;
  spent: bigint;
  /** Roughly, from the ledger count. Null once it can no longer be used. */
  secondsLeft: number | null;
}

/** How a recorded rule stands, given what the chain says (null: it is gone). */
export function standing(
  rule: RuleRecord,
  live: LiveRule | null,
  latest: number,
  paidInTotal: bigint,
  closedAs: Closing | null = null,
): MandateView {
  if (!live) return { rule, status: closedAs ?? "ended", spent: paidInTotal, secondsLeft: null };

  const spent = live.spent ?? (live.used ? BigInt(rule.terms?.budget ?? 0) : paidInTotal);
  if (live.used) return { rule, status: "used", spent, secondsLeft: null };
  if (live.validUntil !== null && live.validUntil < latest) {
    return { rule, status: "expired", spent, secondsLeft: null };
  }
  const secondsLeft = live.validUntil === null ? null : (live.validUntil - latest) * SECONDS_PER_LEDGER;
  return { rule, status: "active", spent, secondsLeft };
}

export interface Overview {
  mandates: MandateView[];
  /** Rules on the account that were not created here, so are not listed. */
  unrecorded: number;
  paused: boolean;
  /** Every agent with a recorded rule (and any asked about), and whether it is frozen. */
  agents: { address: string; frozen: boolean }[];
}

export async function readOverview(deployment: Deployment, store: Store, also: string[] = []): Promise<Overview> {
  const account = deployment.contracts.account.id;
  const reader = deployment.contracts.account.owner;
  const rules = store.rules(account);
  const payments = store.payments(account);
  const paidUnder = (ruleId: number) =>
    payments.reduce((total, payment) => (payment.ruleId === ruleId ? total + payment.amount : total), 0n);

  const [{ sequence: latest }, paused, count] = await Promise.all([
    rpcServer.getLatestLedger(),
    readPaused(deployment, reader),
    readRuleCount(deployment, reader),
  ]);

  let onChain = 0;
  const mandates = await Promise.all(
    rules.map(async (rule) => {
      const live = rule.closedAs ? null : await readRule(deployment, rule.ruleId, reader);
      if (live) onChain++;
      else if (!rule.closedAs) store.close(account, rule.ruleId, "ended");
      return standing(rule, live, latest, paidUnder(rule.ruleId), rule.closedAs);
    }),
  );

  const addresses = [...new Set([...rules.flatMap((rule) => (rule.terms ? [rule.terms.agent] : [])), ...also])];
  const agents = await Promise.all(
    addresses.map(async (address) => ({
      address,
      frozen: await readFrozen(deployment, publicKeyBytes(address), reader),
    })),
  );

  // One rule on the account is the owner's own.
  return { mandates: mandates.reverse(), unrecorded: Math.max(count - 1 - onChain, 0), paused, agents };
}
