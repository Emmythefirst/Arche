import { createHmac } from "node:crypto";
import { Keypair } from "@stellar/stellar-sdk";

/**
 * The key an assistant spends with, for one account. The app's own account keeps
 * the master key itself, so mandates made for it before accounts were separate
 * still work. Every other account gets its own, derived from the master and the
 * account's address: the same account always gets the same key, nobody else's
 * key leads to it, and none has to be stored or paid for, since it only signs.
 */
export function assistantKeyFor(master: Keypair, ownAccount: string, account: string): Keypair {
  if (account === ownAccount) return master;
  const seed = createHmac("sha256", master.rawSecretKey()).update(`arche-assistant:${account}`).digest();
  return Keypair.fromRawEd25519Seed(seed);
}
