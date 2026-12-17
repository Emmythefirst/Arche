/**
 * Builds the contracts, deploys them to testnet and creates the owner's smart
 * account with one agent rule, as in OpenZeppelin's agent wallet walkthrough
 * (using testnet USDC as the token). Run `pnpm setup:testnet` first.
 *
 * Does nothing if the recorded deployment already belongs to the current owner.
 * Pass --fresh to deploy again anyway.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import {
  USDC_CONTRACT,
  deploy,
  externalSigner,
  invoke,
  keyFromEnv,
  readDeployment,
  toStroops,
  transfer,
  writeDeployment,
} from "@arche/core";

const CONTRACTS_DIR = fileURLToPath(new URL("../contracts/", import.meta.url));

/** The agent rule: 5 USDC a day, usable for about a week. */
const SPENDING_LIMIT = toStroops("5");
const PERIOD_LEDGERS = 17_280;
const VALID_FOR_LEDGERS = 120_960;
const ACCOUNT_FUNDING = toStroops("10");

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");

const existing = readDeployment();
if (existing?.contracts.account.owner === owner.publicKey() && !process.argv.includes("--fresh")) {
  console.log(`Already deployed: account ${existing.contracts.account.id}. Pass --fresh to redeploy.`);
  process.exit(0);
}

execFileSync("stellar", ["contract", "build"], { cwd: CONTRACTS_DIR, stdio: "inherit" });
const wasm = (crate: string) => readFileSync(`${CONTRACTS_DIR}target/wasm32v1-none/release/${crate}.wasm`);

const verifier = await deploy(owner, wasm("arche_ed25519_verifier"));
console.log(`ed25519 verifier: ${verifier.id}`);

const policy = await deploy(owner, wasm("arche_spending_limit_policy"));
console.log(`spending limit policy: ${policy.id}`);

const account = await deploy(owner, wasm("arche_account"), [
  externalSigner(verifier.id, owner.rawPublicKey()),
  externalSigner(verifier.id, agent.rawPublicKey()),
  new Address(USDC_CONTRACT).toScVal(),
  new Address(policy.id).toScVal(),
  nativeToScVal(SPENDING_LIMIT, { type: "i128" }),
  xdr.ScVal.scvU32(PERIOD_LEDGERS),
  xdr.ScVal.scvU32(VALID_FOR_LEDGERS),
]);
console.log(`smart account: ${account.id}`);

const funding = await invoke(transfer(USDC_CONTRACT, owner.publicKey(), account.id, ACCOUNT_FUNDING), {
  source: owner,
});
console.log(`funded with 10 USDC: ${funding.hash}`);

writeDeployment({
  network: "testnet",
  usdc: USDC_CONTRACT,
  contracts: {
    ed25519Verifier: verifier,
    spendingLimitPolicy: policy,
    account: { ...account, owner: owner.publicKey(), agent: agent.publicKey(), fundingTx: funding.hash },
  },
});
console.log("Recorded in deployments/testnet.json");
