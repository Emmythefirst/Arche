/**
 * Would a payment go through? Checks every limit, where a contract stops at the
 * first one it fails. Sends nothing. No server imports: the browser runs it.
 */
import { usd } from "./format.ts";

export interface DryRunInput {
  paused: boolean;
  frozen: boolean;
  agent: string;
  active: boolean;
  /** E.g. "18h 24m left". */
  timeLeft: string;
  listed: boolean;
  service: string;
  /** Null when no usable amount was entered. */
  amount: bigint | null;
  maxPayment: bigint;
  budget: bigint;
  /** The budget is the most in any 24 hours, and `spent` what counts in the last 24. */
  renews?: boolean;
  spent: bigint;
}

export interface DryRunRule {
  ok: boolean;
  okText: string;
  badText: string;
  /** Failing it cannot be overruled by an approval. */
  hard: boolean;
}

export type Verdict = "allowed" | "approval" | "blocked" | "no-amount";

export function dryRun(input: DryRunInput) {
  const amount = input.amount;
  const shown = usd(amount ?? 0n);
  const rules: DryRunRule[] = [
    {
      ok: !input.paused && !input.frozen,
      okText: "Spending is switched on",
      badText: input.paused ? "All spending is paused" : `${input.agent} is frozen`,
      hard: true,
    },
    { ok: input.active, okText: `The mandate is active, ${input.timeLeft}`, badText: "The mandate has ended", hard: true },
    {
      ok: input.listed,
      okText: `${input.service} is on the list of services`,
      badText: `${input.service} is not on this mandate’s list`,
      hard: false,
    },
    {
      ok: amount !== null && amount <= input.maxPayment,
      okText: `${shown} is under the ${usd(input.maxPayment)} per-payment max`,
      badText: `${amount === null ? "This amount" : shown} is over the ${usd(input.maxPayment)} per-payment max`,
      hard: false,
    },
    {
      ok: amount !== null && input.spent + amount <= input.budget,
      okText: `${usd(input.spent)} + ${shown} stays inside the ${usd(input.budget)} ${input.renews ? "allowed in 24 hours" : "budget"}`,
      badText: `${usd(input.spent)} + ${shown} would pass the ${usd(input.budget)} ${input.renews ? "allowed in 24 hours" : "budget"}`,
      hard: false,
    },
  ];
  const firstBad = rules.findIndex((rule) => !rule.ok);
  const verdict: Verdict =
    amount === null ? "no-amount" : firstBad < 0 ? "allowed" : rules[firstBad]!.hard ? "blocked" : "approval";
  return { rules, firstBad, verdict };
}
