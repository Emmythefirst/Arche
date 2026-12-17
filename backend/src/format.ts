/** How money and time are written. No server imports: the browser uses it too. */

/** Test USDC written as dollars, as the design does. */
export function usd(units: bigint): string {
  const whole = units / 10_000_000n;
  const cents = (units % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "").padEnd(2, "0");
  return `$${whole.toLocaleString("en-US")}.${cents}`;
}

/** A seller's text goes on one line, without control characters, and short. */
export function tidy(text: string, max = 80): string {
  const flat = text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").replace(/["“”]/g, "'").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;
