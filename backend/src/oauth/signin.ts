/**
 * How an owner proves to the consent screen that they hold the owner key: a
 * SEP-10 challenge, which their wallet signs and which can never be submitted.
 * Each challenge answers one connection request, once.
 */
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
