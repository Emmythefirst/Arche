import { createHash, randomBytes } from "node:crypto";

const SECONDS = 300;
const MAX_WAITING = 2_000;

/**
 * Challenges this server has issued and not yet seen answered. Each works once
 * and for five minutes, and only for the step it was issued for, so an answer
 * cannot be replayed or used for another purpose. Held in memory.
 */
export class Challenges {
  readonly #waiting = new Map<string, { purpose: string; expiresAt: number }>();

  issue(purpose: string, now: number): string {
    for (const [key, entry] of this.#waiting) if (entry.expiresAt <= now) this.#waiting.delete(key);
    // A flood of requests must not grow this without end.
    if (this.#waiting.size >= MAX_WAITING) this.#waiting.delete(this.#waiting.keys().next().value!);
    const challenge = randomBytes(32).toString("base64url");
    this.#waiting.set(hash(challenge), { purpose, expiresAt: now + SECONDS * 1000 });
    return challenge;
  }

  /** True once, for a challenge issued for `purpose` and not yet expired. */
  consume(challenge: string, purpose: string, now: number): boolean {
    const key = hash(challenge);
    const entry = this.#waiting.get(key);
    this.#waiting.delete(key);
    return entry !== undefined && entry.purpose === purpose && entry.expiresAt > now;
  }
}

const hash = (challenge: string) => createHash("sha256").update(challenge).digest("base64url");
