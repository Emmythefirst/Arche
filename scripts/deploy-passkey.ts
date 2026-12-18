/**
 * Adds the passkey verifier to a deployment that was made before it existed,
 * without touching the account or the policies. Safe to run again.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deploy, keyFromEnv, requireDeployment, writeDeployment } from "@arche/core";

const CONTRACTS_DIR = fileURLToPath(new URL("../contracts/", import.meta.url));
const deployment = requireDeployment();

if (deployment.contracts.webauthnVerifier) {
  console.log(`Already deployed: passkey verifier ${deployment.contracts.webauthnVerifier.id}`);
  process.exit(0);
}

execFileSync("stellar", ["contract", "build"], { cwd: CONTRACTS_DIR, stdio: "inherit" });
const wasm = readFileSync(`${CONTRACTS_DIR}target/wasm32v1-none/release/arche_webauthn_verifier.wasm`);
const webauthnVerifier = await deploy(keyFromEnv("OWNER_SECRET"), wasm, []);
console.log(`passkey verifier: ${webauthnVerifier.id}`);

writeDeployment({ ...deployment, contracts: { ...deployment.contracts, webauthnVerifier } });
console.log("Recorded in deployments/testnet.json");
