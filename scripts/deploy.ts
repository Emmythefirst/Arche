/**
 * Builds the contracts, deploys them to testnet, creates the owner's smart
 * account and funds it with testnet USDC. The account starts with only the
 * owner rule: no agent can spend until a mandate is added. Run
 * `pnpm setup:testnet` first.
 *
 * --owner G...  makes that wallet the owner instead of the key in .env. The
 *               demo and check scripts need the .env key to be the owner.
 *
 * Does nothing if the recorded deployment already belongs to the current owner.
 * Pass --fresh to deploy again anyway.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { StrKey } from "@stellar/stellar-sdk";
import {
  USDC_CONTRACT,
  deploy,
  delegatedSigner,
  invoke,
  keyFromEnv,
  readDeployment,
  rpcServer,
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
const webauthnVerifier = await deployCrate("arche_webauthn_verifier");
const spendingLimitPolicy = await deployCrate("arche_spending_limit_policy");
const txMaxPolicy = await deployCrate("arche_tx_max_policy");
const recipientAllowlistPolicy = await deployCrate("arche_recipient_allowlist_policy");
const oneTimePaymentPolicy = await deployCrate("arche_one_time_payment_policy");
// The owner is an ordinary account: the .env key, or the wallet given with --owner.
const flag = process.argv.indexOf("--owner");
const ownerAddress = flag === -1 ? owner.publicKey() : StrKey.encodeEd25519PublicKey(StrKey.decodeEd25519PublicKey(process.argv[flag + 1]!));
// Nothing can have happened to the account before this, so reading payments starts here.
const { sequence: ledger } = await rpcServer.getLatestLedger();
const account = await deployCrate("arche_account", [delegatedSigner(ownerAddress)]);

const funding = await invoke(transfer(USDC_CONTRACT, owner.publicKey(), account.id, ACCOUNT_FUNDING), {
  source: owner,
});
console.log(`funded with 10 USDC: ${funding.hash}`);

writeDeployment({
  network: "testnet",
  usdc: USDC_CONTRACT,
  contracts: {
    ed25519Verifier,
    webauthnVerifier,
    spendingLimitPolicy,
    txMaxPolicy,
    recipientAllowlistPolicy,
    oneTimePaymentPolicy,
    account: { ...account, owner: ownerAddress, fundingTx: funding.hash, ledger },
  },
});
console.log("Recorded in deployments/testnet.json");
