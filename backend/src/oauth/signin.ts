/**
 * How an owner proves to the consent screen that they hold the owner key: a
 * SEP-10 challenge, which their wallet signs and which can never be submitted.
 * Each challenge answers one connection request, once.
 */
import { createHash, randomBytes } from "node:crypto";
import { Keypair, Transaction, TransactionBuilder, WebAuth } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@arche/core";

const SECONDS = 300;

export class SignIn {
  readonly #server = Keypair.random();
  readonly #waiting = new Map<string, { owner: string; request: string; expiresAt: number }>();

  /** `request` is whatever the signature is meant to approve. */
  challenge(owner: string, request: string, host: string, now: number): string {
    for (const [key, entry] of this.#waiting) if (entry.expiresAt <= now) this.#waiting.delete(key);
    const xdr = WebAuth.buildChallengeTx(this.#server, owner, host, SECONDS, NETWORK_PASSPHRASE, host);
    this.#waiting.set(hashOf(read(xdr)), { owner, request, expiresAt: now + SECONDS * 1000 });
    return xdr;
  }

  verify(signedXdr: string, owner: string, request: string, now: number): boolean {
    let signed: Transaction;
    try {
      signed = read(signedXdr);
    } catch {
      return false;
    }
    // Only a transaction we built is in the list, and it leaves on first use.
    const key = hashOf(signed);
    const entry = this.#waiting.get(key);
    this.#waiting.delete(key);
    if (!entry || entry.owner !== owner || entry.request !== request || entry.expiresAt <= now) return false;
    return WebAuth.verifyTxSignedBy(signed, owner);
  }
}

function read(xdr: string): Transaction {
  const transaction = TransactionBuilder.fromXdr(xdr, NETWORK_PASSPHRASE);
  if (!(transaction instanceof Transaction)) throw new Error("Not a challenge");
  return transaction;
}

const hashOf = (transaction: Transaction) => Array.from(transaction.hash()).join(",");

const SESSION_SECONDS = 8 * 60 * 60;

/**
 * The owner signed in with their wallet. Kept in memory: a restart asks the
 * owner to sign in again. Only hashes are held, so a memory dump cannot be
 * replayed as a cookie.
 */
export class Sessions {
  readonly #open = new Map<string, { expiresAt: number; account?: string; credential?: string }>();

  /**
   * Returns the secret to give the browser. A session made by signing in with a
   * passkey is for that person's `account`; one made with the owner's wallet is
   * for the app's own account and names none.
   */
  open(now: number, account?: string, credential?: string): string {
    for (const [hash, entry] of this.#open) if (entry.expiresAt <= now) this.#open.delete(hash);
    const secret = randomBytes(32).toString("base64url");
    this.#open.set(sha(secret), {
      expiresAt: now + SESSION_SECONDS * 1000,
      ...(account ? { account } : {}),
      ...(credential ? { credential } : {}),
    });
    return secret;
  }

  valid(secret: string | undefined, now: number): boolean {
    const entry = secret ? this.#open.get(sha(secret)) : undefined;
    return entry !== undefined && entry.expiresAt > now;
  }

  /** The passkey a session was opened with, which is the one that signs for it. */
  credential(secret: string | undefined, now: number): string | undefined {
    const entry = secret ? this.#open.get(sha(secret)) : undefined;
    return entry && entry.expiresAt > now ? entry.credential : undefined;
  }

  /** The account a passkey session is for, if it is one. */
  account(secret: string | undefined, now: number): string | undefined {
    const entry = secret ? this.#open.get(sha(secret)) : undefined;
    return entry && entry.expiresAt > now ? entry.account : undefined;
  }

  close(secret: string | undefined): void {
    if (secret) this.#open.delete(sha(secret));
  }
}

export const SESSION_MAX_AGE = SESSION_SECONDS;
const sha = (secret: string) => createHash("sha256").update(secret).digest("base64url");
