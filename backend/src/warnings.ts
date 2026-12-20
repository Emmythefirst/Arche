/**
 * Fixed rules that point out unusual spending, each with the numbers behind it.
 * Warnings only: nothing here stops a payment, the contracts do that.
 */
import { usd } from "./format.ts";
import type { Receipt } from "./receipts.ts";

export interface Warning {
  /** Stable, so that a dismissed warning stays dismissed. */
  id: string;
  ruleId: number | null;
  kind: string;
  body: string;
  nums: string;
}

export interface WatchedMandate {
  ruleId: number;
  task: string;
  agent: string;
  budget: bigint;
  spent: bigint;
  renews?: boolean;
  createdAt: string;
  /** Null when it can no longer be used. */
  secondsLeft: number | null;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DUPLICATE_WINDOW = 10 * MINUTE;
const PACE_FACTOR = 3;

const time = (at: string) => new Date(at).toISOString().slice(11, 16);
const hours = (seconds: number) => {
  const whole = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return whole === 0 ? `${minutes}m` : `${whole}h ${minutes}m`;
};

function group<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

function duplicates(paid: Receipt[]): Warning[] {
  const same = group(paid, (r) => `${r.mandate.ruleId}|${r.merchant.address}|${r.amount}|${r.resource}`);
  return [...same.values()].flatMap((receipts) => {
    const last = Date.parse(receipts.at(-1)!.at);
    const close = receipts.filter((r) => last - Date.parse(r.at) <= DUPLICATE_WINDOW);
    if (close.length < 2) return [];
    const minutes = Math.max(1, Math.ceil((last - Date.parse(close[0]!.at)) / MINUTE));
    const { merchant, amount, mandate } = close[0]!;
    return [
      {
        id: `duplicate|${mandate.ruleId}|${merchant.address}|${amount}|${close.at(-1)!.at}`,
        ruleId: mandate.ruleId,
        kind: "Duplicate payment",
        body: `${merchant.name === "unrecognized" ? "An unrecognized seller" : merchant.name} was paid ${usd(amount!)} ${close.length} times in ${minutes} minute${minutes === 1 ? "" : "s"} for what looks like the same thing.`,
        nums: `${close.length} payments · ${close.map((r) => time(r.at)).join(", ")} UTC · same amount`,
      },
    ];
  });
}

function unfamiliar(receipts: Receipt[], agentOf: (ruleId: number | null) => string): Warning[] {
  const strangers = group(
    receipts.filter((r) => r.merchant.trust === "unknown" && r.merchant.address),
    (r) => r.merchant.address!,
  );
  return [...strangers.values()].map(([first]) => ({
    id: `unfamiliar|${first!.merchant.address}`,
    ruleId: first!.mandate.ruleId,
    kind: "Unfamiliar service",
    body: `${agentOf(first!.mandate.ruleId)} ${first!.status === "paid" ? "paid" : "tried to pay"} ${first!.merchant.name === "unrecognized" ? "an unrecognized seller" : first!.merchant.name}, which is not a recognized service.${first!.status === "blocked" ? " It was blocked." : ""}`,
    nums: `First attempt · ${usd(first!.amount ?? 0n)} · ${first!.status === "blocked" ? "refused" : "paid"}`,
  }));
}

function repeatedRefusals(blocked: Receipt[], mandates: WatchedMandate[], now: number): Warning[] {
  const recent = blocked.filter((r) => now - Date.parse(r.at) <= HOUR);
  return [...group(recent, (r) => String(r.mandate.ruleId)).values()].flatMap((receipts) => {
    if (receipts.length < 2) return [];
    const ruleId = receipts[0]!.mandate.ruleId;
    const task = mandates.find((m) => m.ruleId === ruleId)?.task ?? receipts[0]!.mandate.name ?? "a mandate";
    return [
      {
        id: `refusals|${ruleId}|${new Date(now).toISOString().slice(0, 13)}`,
        ruleId,
        kind: "Repeated refusals",
        body: `${receipts.length} payments were refused in the last hour on ${task}.`,
        nums: `${receipts.length} refusals in 60 min`,
      },
    ];
  });
}

/** The last hour against the average of the hours before it, in the last day. */
function pace(paid: Receipt[], mandates: WatchedMandate[], now: number): Warning[] {
  const agentRules = group(mandates, (m) => m.agent);
  return [...agentRules.entries()].flatMap(([agent, rules]) => {
    const ids = new Set(rules.map((m) => m.ruleId));
    const theirs = paid.filter((r) => ids.has(r.mandate.ruleId!) && now - Date.parse(r.at) <= 24 * HOUR);
    const latest = theirs.filter((r) => now - Date.parse(r.at) <= HOUR);
    const earlier = theirs.filter((r) => now - Date.parse(r.at) > HOUR);
    if (earlier.length < 3 || latest.length === 0) return [];

    const total = (receipts: Receipt[]) => receipts.reduce((sum, r) => sum + Number(r.amount), 0);
    const spanHours = Math.max(1, (now - HOUR - Math.min(...earlier.map((r) => Date.parse(r.at)))) / HOUR);
    const usual = total(earlier) / spanHours;
    const current = total(latest);
    if (current < usual * PACE_FACTOR) return [];
    return [
      {
        id: `pace|${agent}|${new Date(now).toISOString().slice(0, 13)}`,
        ruleId: latest[0]!.mandate.ruleId,
        kind: "Spending pace",
        body: `${agent} is spending about ${Math.round(current / usual)} times faster than its recent average.`,
        nums: `${usd(BigInt(Math.round(current)))} in the last hour · ${usd(BigInt(Math.round(usual)))} per hour usual`,
      },
    ];
  });
}

/** Whether the budget, spent at the rate so far, runs out before the deadline. */
function forecast(mandates: WatchedMandate[], now: number): Warning[] {
  return mandates.flatMap((mandate) => {
    const elapsed = (now - Date.parse(mandate.createdAt)) / 1000;
    const left = mandate.budget - mandate.spent;
    // A budget that refills does not run out before its deadline in the same sense.
    if (mandate.renews) return [];
    // A first few minutes say nothing about a rate.
    if (mandate.secondsLeft === null || mandate.spent <= 0n || left <= 0n || elapsed < 15 * 60) return [];
    const secondsToEmpty = Number(left) / (Number(mandate.spent) / elapsed);
    if (secondsToEmpty >= mandate.secondsLeft) return [];
    return [
      {
        id: `forecast|${mandate.ruleId}`,
        ruleId: mandate.ruleId,
        kind: "Budget forecast",
        body: `At this pace the ${usd(mandate.budget)} budget runs out in about ${hours(secondsToEmpty)}, well before the deadline.`,
        nums: `${usd(mandate.spent)} of ${usd(mandate.budget)} used · ${hours(elapsed)} elapsed`,
      },
    ];
  });
}

export function findWarnings(
  receipts: Receipt[],
  mandates: WatchedMandate[],
  agentOf: (ruleId: number | null) => string,
  now: number,
): Warning[] {
  const ordered = [...receipts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const recent = ordered.filter((r) => now - Date.parse(r.at) <= 24 * HOUR);
  const paid = recent.filter((r) => r.status === "paid");
  return [
    ...duplicates(paid),
    ...unfamiliar(recent, agentOf),
    ...repeatedRefusals(recent.filter((r) => r.status === "blocked"), mandates, now),
    ...pace(paid, mandates, now),
    ...forecast(mandates, now),
  ];
}
