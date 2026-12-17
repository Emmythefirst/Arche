/** Wording shared by server and browser. No server imports here. */

export function usdc(units: bigint): string {
  const whole = units / 10_000_000n;
  const fraction = (units % 10_000_000n).toString().padStart(7, "0").replace(/0+$/, "").padEnd(2, "0");
  return `${whole.toLocaleString("en-US")}.${fraction}`;
}

export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

export function duration(seconds: number): string {
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (seconds >= 2 * 86_400) return plural(Math.round(seconds / 86_400), "day");
  if (seconds >= 3_600) return plural(Math.round(seconds / 3_600), "hour");
  return plural(Math.max(Math.round(seconds / 60), 1), "minute");
}

export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "no one yet";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
