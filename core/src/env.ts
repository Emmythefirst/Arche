import { existsSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";

const ENV_PATH = new URL("../../.env", import.meta.url);

/** Loads .env and returns the named key. */
export function keyFromEnv(name: "OWNER_SECRET" | "AGENT_SECRET" | "MERCHANT_SECRET" | "FACILITATOR_SECRET"): Keypair {
  if (!process.env[name] && existsSync(ENV_PATH)) process.loadEnvFile(ENV_PATH);
  const secret = process.env[name];
  if (!secret) throw new Error(`${name} is not set. Run \`pnpm setup:testnet\` first.`);
  return Keypair.fromSecret(secret);
}
