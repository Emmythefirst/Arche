/**
 * Builds the contracts, deploys them to testnet, creates the owner's smart
 * account and funds it with testnet USDC. The account starts with only the
 * owner rule: no agent can spend until a mandate is added. Run
 * `pnpm setup:testnet` first.
 *
 * Does nothing if the recorded deployment already belongs to the current owner.
 * Pass --fresh to deploy again anyway.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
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
const ACCOUNT_FUNDING = toStroops("10");

const owner = keyFromEnv("OWNER_SECRET");

const existing = readDeployment();
const current = existing?.contracts.account.owner === owner.publicKey() && existing.contracts.oneTimePaymentPolicy;
if (current && !process.argv.includes("--fresh")) {
  console.log(`Already deployed: account ${existing.contracts.account.id}. Pass --fresh to redeploy.`);
  process.exit(0);
}

execFileSync("stellar", ["contract", "build"], { cwd: CONTRACTS_DIR, stdio: "inherit" });

async function deployCrate(crate: string, args: Parameters<typeof deploy>[2] = []) {
  const contract = await deploy(owner, readFileSync(`${CONTRACTS_DIR}target/wasm32v1-none/release/${crate}.wasm`), args);
  console.log(`${crate}: ${contract.id}`);
  return contract;
}

const ed25519Verifier = await deployCrate("arche_ed25519_verifier");
const spendingLimitPolicy = await deployCrate("arche_spending_limit_policy");
const txMaxPolicy = await deployCrate("arche_tx_max_policy");
const recipientAllowlistPolicy = await deployCrate("arche_recipient_allowlist_policy");
const oneTimePaymentPolicy = await deployCrate("arche_one_time_payment_policy");
const account = await deployCrate("arche_account", [externalSigner(ed25519Verifier.id, owner.rawPublicKey())]);

const funding = await invoke(transfer(USDC_CONTRACT, owner.publicKey(), account.id, ACCOUNT_FUNDING), {
  source: owner,
});
console.log(`funded with 10 USDC: ${funding.hash}`);

writeDeployment({
  network: "testnet",
  usdc: USDC_CONTRACT,
  contracts: {
    ed25519Verifier,
    spendingLimitPolicy,
    txMaxPolicy,
    recipientAllowlistPolicy,
    oneTimePaymentPolicy,
    account: { ...account, owner: owner.publicKey(), fundingTx: funding.hash },
  },
});
console.log("Recorded in deployments/testnet.json");
