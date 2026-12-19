/**
 * Amounts can be shown in other currencies at a public, indicative rate from ExchangeRate-API
 * (https://www.exchangerate-api.com), which asks to be credited where shown. One reply holds them all.
 */
const URL = "https://open.er-api.com/v6/latest/USD";
const KEEP_FOR = 6 * 60 * 60 * 1000;

let cached: { rates: Record<string, number>; at: number } | undefined;

/** Units of each currency per dollar: the last known rates, or none if there have never been any. */
export async function exchangeRates(fetcher: typeof fetch = fetch, now = Date.now()): Promise<Record<string, number>> {
  if (cached && now - cached.at < KEEP_FOR) return cached.rates;
  try {
    const response = await fetcher(URL, { signal: AbortSignal.timeout(5_000) });
    const found = ((await response.json()) as { rates?: Record<string, unknown> }).rates ?? {};
    const rates: Record<string, number> = {};
    for (const [code, rate] of Object.entries(found)) if (typeof rate === "number" && rate > 0) rates[code] = rate;
    if (Object.keys(rates).length > 0) cached = { rates, at: now };
  } catch {
    // The rates are a convenience; dollar amounts do not depend on them.
  }
  return cached?.rates ?? {};
}

/** Naira per dollar, or the last known rate, or null if there has never been one. */
export async function nairaRate(fetcher: typeof fetch = fetch, now = Date.now()): Promise<number | null> {
  return (await exchangeRates(fetcher, now)).NGN ?? null;
}
