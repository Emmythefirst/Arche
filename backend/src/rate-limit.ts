/**
 * Lets a key (an address, say) do something only so often, and the whole
 * service only so often. Held in memory, which is enough to keep one person
 * from emptying the faucet; it starts over when the server restarts.
 */
export class RateLimit {
  readonly #seen = new Map<string, number[]>();
  readonly #all: number[] = [];

  readonly #perKey: number;
  readonly #overall: number;
  readonly #windowMs: number;

  constructor(perKey: number, overall: number, windowMs: number) {
    this.#perKey = perKey;
    this.#overall = overall;
    this.#windowMs = windowMs;
  }

  /** Gives back the slot `key` last took, for when what it was for did not happen. */
  refund(key: string): void {
    this.#seen.get(key)?.pop();
    this.#all.pop();
  }

  /** True, and counts it, if `key` may go ahead now. */
  allow(key: string, now: number): boolean {
    const recent = (times: number[]) => times.filter((time) => now - time < this.#windowMs);
    const mine = recent(this.#seen.get(key) ?? []);
    const everyone = recent(this.#all);
    this.#all.length = 0;
    this.#all.push(...everyone);
    if (mine.length >= this.#perKey || everyone.length >= this.#overall) {
      this.#seen.set(key, mine);
      return false;
    }
    mine.push(now);
    this.#all.push(now);
    this.#seen.set(key, mine);
    // Forget keys that have gone quiet.
    for (const [other, times] of this.#seen) if (other !== key && recent(times).length === 0) this.#seen.delete(other);
    return true;
  }
}
