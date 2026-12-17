/**
 * The naira view uses a public, indicative USD rate from ExchangeRate-API
 * (https://www.exchangerate-api.com), which asks to be credited where shown.
 */
const URL = "https://open.er-api.com/v6/latest/USD";
const KEEP_FOR = 6 * 60 * 60 * 1000;

let cached: { rate: number; at: number } | undefined;

/** Naira per dollar, or the last known rate, or null if there has never been one. */
export async function nairaRate(fetcher: typeof fetch = fetch, now = Date.now()): Promise<number | null> {
  if (cached && now - cached.at < KEEP_FOR) return cached.rate;
  try {
    const response = await fetcher(URL, { signal: AbortSignal.timeout(5_000) });
    const rate = ((await response.json()) as { rates?: { NGN?: number } }).rates?.NGN;
    if (rate && rate > 0) cached = { rate, at: now };
  } catch {
    // The rate is a convenience; dollar amounts do not depend on it.
  }
  return cached?.rate ?? null;
}
