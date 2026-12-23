import "server-only";
import { createHash } from "node:crypto";
import { instantiate, invoke, keyFromEnv, passkeySigner, toStroops, transfer, usdcHeld } from "@arche/core";
import type { Deployment } from "@arche/core";
import { Challenges } from "@arche/backend/passkey/challenges";
import { RateLimit } from "@arche/backend/rate-limit";
import { rpcServer } from "@arche/core";
import { DAY_MS, dailyBudget, withinBudget } from "@arche/backend/faucet";
import { store } from "./context";
import { publicUrl } from "./oauth";

/** The key that pays fees for people who sign in with a passkey, and funds new accounts. */
export function sponsorKey() {
  try {
    return keyFromEnv("SPONSOR_SECRET");
  } catch {
    return undefined;
  }
}

/** Passkeys work only where a sponsor key is set and the passkey verifier is deployed. */
export const passkeysAvailable = (current: Deployment | undefined): boolean =>
  !!current?.contracts.webauthnVerifier && !!sponsorKey();

/**
 * The website a passkey belongs to. It cannot change once people have made
 * passkeys, so it is a setting: `ARCHE_RP_ID`, by default this app's own address.
 */
export const rpId = (): string => process.env.ARCHE_RP_ID?.trim() || new URL(publicUrl()).hostname;
export const origins = (): string[] => [new URL(publicUrl()).origin];

const shared = globalThis as unknown as { archePasskey?: { challenges: Challenges; signups: RateLimit; faucet: RateLimit; clients: RateLimit } };
const state = () =>
  (shared.archePasskey ??= {
    challenges: new Challenges(),
    // Three accounts an hour from one address, a hundred a day from everywhere.
    signups: new RateLimit(3, 100, 3_600_000),
    // More test money: once a day for each account, and 200 a day from everywhere.
    faucet: new RateLimit(1, 200, 24 * 3_600_000),
    // An assistant app registers itself once per connection: twenty an hour from one address is plenty.
    clients: new RateLimit(20, 2_000, 3_600_000),
  });
export const challenges = (): Challenges => state().challenges;
export const mayCreateAccount = (who: string): boolean => state().signups.allow(who, Date.now());
export const mayRegisterClient = (who: string): boolean => state().clients.allow(who, Date.now());
export const mayGetTestMoney = (account: string): boolean => state().faucet.allow(account, Date.now());
export const returnTestMoneySlot = (account: string): void => state().faucet.refund(account);

/** Test USDC a new account starts with. */
const STARTING_USDC = () => toStroops(process.env.ARCHE_FAUCET_USDC?.trim() || "5");

/**
 * Creates the account for a new passkey, paid for by the sponsor. Its address is
 * fixed by the passkey's id, so asking twice finds the same account.
 */
export async function createAccount(
  current: Deployment,
  credentialId: Uint8Array,
  publicKey: Uint8Array,
): Promise<{ id: string; ledger: number; funded: boolean }> {
  const sponsor = sponsorKey()!;
  const verifier = current.contracts.webauthnVerifier!.id;
  const salt = createHash("sha256").update(Buffer.concat([Buffer.from("arche-account:"), credentialId])).digest();
  const { sequence: ledger } = await rpcServer.getLatestLedger();
  const created = await instantiate(sponsor, current.contracts.account.wasmHash, [passkeySigner(verifier, publicKey)], salt);

  // A gift of test money, within the day's budget and what the sponsor holds. A new account works without it.
  let funded = false;
  try {
    funded = (await giveTestMoney(current, created.id)) !== undefined;
  } catch (error) {
    console.error("Could not give the new account its test USDC:", error);
  }
  return { id: created.id, ledger, funded };
}

/**
 * Sends test USDC from the sponsor to an account. Returns how much, or undefined when
 * there is none to give: the day's budget (`ARCHE_FAUCET_DAILY`) is used up, or the sponsor holds too little.
 */
export async function giveTestMoney(current: Deployment, account: string): Promise<bigint | undefined> {
  const sponsor = sponsorKey()!;
  const amount = STARTING_USDC();
  const now = Date.now();
  const budget = dailyBudget(process.env.ARCHE_FAUCET_DAILY);
  if (!withinBudget(store().giftedSince(new Date(now - DAY_MS).toISOString()), amount, budget)) {
    console.warn("Test money: the daily budget is used up, so nothing more is given today.");
    return undefined;
  }
  const held = await usdcHeld(current, sponsor.publicKey(), sponsor.publicKey());
  if (held < amount) {
    console.warn("Test money: the sponsor key holds too little USDC. Top it up (pnpm setup:testnet).");
    return undefined;
  }
  const reservation = store().reserveGift(account, amount, new Date(now).toISOString());
  try {
    await invoke(transfer(current.usdc, sponsor.publicKey(), account, amount), { source: sponsor });
  } catch (error) {
    store().releaseGift(reservation);
    throw error;
  }
  // A warning in the logs before it runs dry, for whoever runs the server.
  if (held - amount < amount * 10n) console.warn("Test money: the sponsor key is running low on USDC.");
  return amount;
}
