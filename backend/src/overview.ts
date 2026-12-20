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
  /** Against the budget: everything paid, or for a budget that renews and is running, what counts in its window. */
  spent: bigint;
  /** For a budget that renews, everything paid over its life. */
  paid?: bigint;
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
  const renews = rule.terms?.periodLedgers !== undefined;
  const view = (status: MandateStatus, spent: bigint, secondsLeft: number | null): MandateView => ({
    rule,
    status,
    spent,
    secondsLeft,
    ...(renews ? { paid: paidInTotal } : {}),
  });
  if (!live) return view(closedAs ?? "ended", paidInTotal, null);

  const counted = live.spent ?? (live.used ? BigInt(rule.terms?.budget ?? 0) : paidInTotal);
  const expired = !live.used && live.validUntil !== null && live.validUntil < latest;
  // A renewing budget is measured by its window while it runs, and by everything it paid once it is over.
  const spent = !renews ? counted : live.used || expired ? paidInTotal : (live.recent ?? counted);
  if (live.used) return view("used", spent, null);
  if (expired) return view("expired", spent, null);
  return view("active", spent, live.validUntil === null ? null : (live.validUntil - latest) * SECONDS_PER_LEDGER);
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
      const live = rule.closedAs ? null : await readRule(deployment, rule.ruleId, reader, latest);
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
