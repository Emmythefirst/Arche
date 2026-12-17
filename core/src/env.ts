import { existsSync } from "node:fs";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { Keypair } from "@stellar/stellar-sdk";

// Node gives each of a host's addresses 250 ms to connect, which is too short on
// some networks (seen under WSL) and fails requests that curl completes.
setDefaultAutoSelectFamilyAttemptTimeout(2_000);

const ENV_PATH = new URL("../../.env", import.meta.url);

type KeyName =
  | "OWNER_SECRET"
  | "AGENT_SECRET"
  | "FACILITATOR_SECRET"
  | "MERCHANT_SECRET"
  | "REPORTS_MERCHANT_SECRET"
  | "UNLISTED_MERCHANT_SECRET";

/** Loads .env and returns the named key. */
export function keyFromEnv(name: KeyName): Keypair {
  if (!process.env[name] && existsSync(ENV_PATH)) process.loadEnvFile(ENV_PATH);
  const secret = process.env[name];
  if (!secret) throw new Error(`${name} is not set. Run \`pnpm setup:testnet\` first.`);
  return Keypair.fromSecret(secret);
}
