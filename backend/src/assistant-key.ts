import { createHmac } from "node:crypto";
import { Keypair } from "@stellar/stellar-sdk";

/**
 * The key an assistant spends with, for one account. The app's own account keeps
 * the master key itself, so mandates made for it before accounts were separate
 * still work. Every other account gets its own, derived from the master and the
 * account's address: the same account always gets the same key, nobody else's
 * key leads to it, and none has to be stored or paid for, since it only signs.
 */
/**
 * The key one connection spends with. An account's first connection keeps the account's key, so whatever was
 * set up for it before connections were told apart keeps working. Every later connection gets a key of its own,
 * derived from the account and the connection's id: nobody else's key leads to it, and none has to be stored.
 * Each is a separate agent, with mandates, a freeze switch and a history of its own.
 */
export function connectionKeyFor(master: Keypair, ownAccount: string, account: string, grantId: string, firstGrantId: string): Keypair {
  if (grantId === firstGrantId) return assistantKeyFor(master, ownAccount, account);
  const seed = createHmac("sha256", master.rawSecretKey()).update(`arche-assistant:${account}:${grantId}`).digest();
  return Keypair.fromRawEd25519Seed(seed);
}

export function assistantKeyFor(master: Keypair, ownAccount: string, account: string): Keypair {
  if (account === ownAccount) return master;
  const seed = createHmac("sha256", master.rawSecretKey()).update(`arche-assistant:${account}`).digest();
  return Keypair.fromRawEd25519Seed(seed);
}

/**
 * The key our scripted demo agent spends with, for one account: the app's own account uses the agent key itself, every
 * other account one of its own, so one person's demo can never spend inside another's mandate.
 */
export function demoKeyFor(master: Keypair, ownAccount: string, account: string): Keypair {
  if (account === ownAccount) return master;
  const seed = createHmac("sha256", master.rawSecretKey()).update(`arche-demo:${account}`).digest();
  return Keypair.fromRawEd25519Seed(seed);
}
