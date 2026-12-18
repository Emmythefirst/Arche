/** How much test money the sponsor may give away in a day, so a busy day cannot empty it. */
import { toStroops } from "@arche/core";

export const DAY_MS = 24 * 3_600_000;

/** `ARCHE_FAUCET_DAILY` in USDC; anything that is not a positive amount gives the default (100). */
export function dailyBudget(raw: string | undefined): bigint {
  const fallback = toStroops("100");
  const text = raw?.trim();
  if (!text) return fallback;
  try {
    const amount = toStroops(text);
    return amount > 0n ? amount : fallback;
  } catch {
    return fallback;
  }
}

/** Whether giving `amount` more keeps the day's gifts within the budget. */
export const withinBudget = (spent: bigint, amount: bigint, budget: bigint): boolean => spent + amount <= budget;
