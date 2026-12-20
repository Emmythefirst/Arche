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

/** A sign-in lasts this long from the last time the app was opened. */
const SESSION_SECONDS = 7 * 24 * 60 * 60;
/** Its end is only moved once it is this far behind, so that opening the app does not write every time. */
const RENEW_AFTER_SECONDS = 60 * 60;

export interface SessionEntry {
  expiresAt: number;
  /** For a passkey or added-wallet sign-in, whose account. The app's own owner names none. */
  account?: string;
  /** Which passkey or wallet signed in. */
  credential?: string;
}

/** Where sessions are kept, by the hash of their secret. The app keeps them in its database. */
export interface SessionStore {
  saveSession(hash: string, entry: SessionEntry): void;
  session(hash: string): SessionEntry | undefined;
  dropSession(hash: string): void;
  dropExpiredSessions(now: number): void;
}

function inMemory(): SessionStore {
  const open = new Map<string, SessionEntry>();
  return {
    saveSession: (hash, entry) => void open.set(hash, entry),
    session: (hash) => open.get(hash),
    dropSession: (hash) => void open.delete(hash),
    dropExpiredSessions: (now) => {
      for (const [hash, entry] of open) if (entry.expiresAt <= now) open.delete(hash);
    },
  };
}

/**
 * Who has signed in. Only hashes of the secrets are kept, so reading the store
 * does not give anyone a cookie that works.
 */
export class Sessions {
  readonly #keep: SessionStore;

  constructor(keep: SessionStore = inMemory()) {
    this.#keep = keep;
  }

  /**
   * Returns the secret to give the browser. A session made by signing in with a
   * passkey is for that person's `account`; one made with the owner's wallet is
   * for the app's own account and names none.
   */
  open(now: number, account?: string, credential?: string): string {
    this.#keep.dropExpiredSessions(now);
    const secret = randomBytes(32).toString("base64url");
    this.#keep.saveSession(sha(secret), {
      expiresAt: now + SESSION_SECONDS * 1000,
      ...(account ? { account } : {}),
      ...(credential ? { credential } : {}),
    });
    return secret;
  }

  /** The session a secret opens, while it lasts. */
  #find(secret: string | undefined, now: number): SessionEntry | undefined {
    const entry = secret ? this.#keep.session(sha(secret)) : undefined;
    return entry && entry.expiresAt > now ? entry : undefined;
  }

  /** Starts the days again. True if the end moved, so the browser's cookie should be sent afresh. */
  renew(secret: string | undefined, now: number): boolean {
    const entry = this.#find(secret, now);
    const expiresAt = now + SESSION_SECONDS * 1000;
    if (!entry || expiresAt - entry.expiresAt < RENEW_AFTER_SECONDS * 1000) return false;
    this.#keep.saveSession(sha(secret!), { ...entry, expiresAt });
    return true;
  }

  valid(secret: string | undefined, now: number): boolean {
    return this.#find(secret, now) !== undefined;
  }

  /** The passkey a session was opened with, which is the one that signs for it. */
  credential(secret: string | undefined, now: number): string | undefined {
    return this.#find(secret, now)?.credential;
  }

  /** The account a passkey session is for, if it is one. */
  account(secret: string | undefined, now: number): string | undefined {
    return this.#find(secret, now)?.account;
  }

  close(secret: string | undefined): void {
    if (secret) this.#keep.dropSession(sha(secret));
  }
}

export const SESSION_MAX_AGE = SESSION_SECONDS;
const sha = (secret: string) => createHash("sha256").update(secret).digest("base64url");
