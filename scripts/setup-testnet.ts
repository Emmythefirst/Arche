/**
 * Creates the owner, agent, merchant and facilitator testnet keys (kept in .env), funds them
 * with XLM from Friendbot, gives the merchant a USDC trustline and buys the
 * owner some testnet USDC. Safe to run again: it reuses existing keys and only
 * does what is still missing.
 */
import { existsSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { parseEnv } from "node:util";
import { BASE_FEE, Keypair, NotFoundError, Operation, TransactionBuilder, Asset } from "@stellar/stellar-sdk";
import type { Horizon } from "@stellar/stellar-sdk";
import { upsertEnv } from "./lib/env-file.ts";
import { FRIENDBOT_URL, NETWORK_PASSPHRASE, USDC, horizon } from "@arche/core";

const ENV_PATH = new URL("../.env", import.meta.url);
const EXAMPLE_PATH = new URL("../.env.example", import.meta.url);

const USDC_TARGET = 100;
/** How far the price may move between quoting and buying. */
const SLIPPAGE = 1.05;

function loadKeys() {
  const text = readFileSync(existsSync(ENV_PATH) ? ENV_PATH : EXAMPLE_PATH, "utf8");
  const env = parseEnv(text);
  const owner = env.OWNER_SECRET ? Keypair.fromSecret(env.OWNER_SECRET) : Keypair.random();
  const agent = env.AGENT_SECRET ? Keypair.fromSecret(env.AGENT_SECRET) : Keypair.random();
  const merchant = env.MERCHANT_SECRET ? Keypair.fromSecret(env.MERCHANT_SECRET) : Keypair.random();
  const facilitator = env.FACILITATOR_SECRET ? Keypair.fromSecret(env.FACILITATOR_SECRET) : Keypair.random();

  // Saved before any network call, so a failed run never loses a funded key.
  const secrets = {
    OWNER_SECRET: owner.secret(),
    AGENT_SECRET: agent.secret(),
    MERCHANT_SECRET: merchant.secret(),
    FACILITATOR_SECRET: facilitator.secret(),
  };
  writeFileSync(ENV_PATH, upsertEnv(text, secrets), { mode: 0o600 });
  chmodSync(ENV_PATH, 0o600);

  return { owner, agent, merchant, facilitator };
}

async function loadAccount(publicKey: string): Promise<Horizon.AccountResponse | undefined> {
  try {
    return await horizon.loadAccount(publicKey);
  } catch (error) {
    if (error instanceof NotFoundError) return undefined;
    throw error;
  }
}

async function ensureFunded(publicKey: string): Promise<Horizon.AccountResponse> {
  const existing = await loadAccount(publicKey);
  if (existing) return existing;

  const response = await fetch(`${FRIENDBOT_URL}?addr=${publicKey}`);
  if (!response.ok) throw new Error(`Friendbot failed with HTTP ${response.status}`);
  return horizon.loadAccount(publicKey);
}

async function submit(signer: Keypair, operation: ReturnType<typeof Operation.payment>): Promise<string> {
  const account = await horizon.loadAccount(signer.publicKey());
  const transaction = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(operation)
    .setTimeout(60)
    .build();
  transaction.sign(signer);
  return (await horizon.submitTransaction(transaction)).hash;
}

function usdcBalance(account: Horizon.AccountResponse): number | undefined {
  const line = account.balances.find(
    (balance) => "asset_code" in balance && balance.asset_code === USDC.code && balance.asset_issuer === USDC.issuer,
  );
  return line ? Number(line.balance) : undefined;
}

/** Returns the account's USDC balance, adding the trustline if it has none. */
async function ensureTrustline(key: Keypair, account: Horizon.AccountResponse): Promise<number> {
  const balance = usdcBalance(account);
  if (balance !== undefined) return balance;

  console.log(`USDC trustline: ${await submit(key, Operation.changeTrust({ asset: USDC }))}`);
  return 0;
}

async function ensureUsdc(owner: Keypair, account: Horizon.AccountResponse): Promise<void> {
  const balance = await ensureTrustline(owner, account);

  // Stellar amounts have at most 7 decimal places.
  const missing = (USDC_TARGET - balance).toFixed(7);
  if (Number(missing) <= 0) return;

  const { records } = await horizon.strictReceivePaths([Asset.native()], USDC, missing).call();
  const cheapest = records.sort((a, b) => Number(a.source_amount) - Number(b.source_amount))[0];
  if (!cheapest) throw new Error("No XLM to USDC path on testnet right now. Try again later.");

  const hash = await submit(
    owner,
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: (Number(cheapest.source_amount) * SLIPPAGE).toFixed(7),
      destination: owner.publicKey(),
      destAsset: USDC,
      destAmount: missing,
      path: cheapest.path.map((hop) =>
        hop.asset_type === "native" ? Asset.native() : new Asset(hop.asset_code, hop.asset_issuer),
      ),
    }),
  );
  console.log(`Bought ${missing} USDC: ${hash}`);
}

const { owner, agent, merchant, facilitator } = loadKeys();

const ownerAccount = await ensureFunded(owner.publicKey());
await ensureFunded(agent.publicKey());
await ensureTrustline(merchant, await ensureFunded(merchant.publicKey()));
await ensureFunded(facilitator.publicKey());
await ensureUsdc(owner, ownerAccount);

const final = await horizon.loadAccount(owner.publicKey());
console.log(`Owner: ${owner.publicKey()} (${usdcBalance(final)} USDC)`);
console.log(`Agent: ${agent.publicKey()}`);
console.log(`Merchant: ${merchant.publicKey()}`);
console.log(`Facilitator: ${facilitator.publicKey()}`);
console.log("Secret keys are in .env (testnet only, not committed).");
