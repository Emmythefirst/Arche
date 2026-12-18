import { existsSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import { hardenNetwork } from "./net.ts";
import { fromRoot } from "./root.ts";

hardenNetwork();


type KeyName =
  | "OWNER_SECRET"
  | "AGENT_SECRET"
  | "ASSISTANT_SECRET"
  | "SPONSOR_SECRET"
  | "FACILITATOR_SECRET"
  | "MERCHANT_SECRET"
  | "SIGNALBOARD_SECRET"
  | "PLAINWIRE_SECRET"
  | "MAPFEED_SECRET"
  | "UNLISTED_MERCHANT_SECRET";

/** Loads .env and returns the named key. */
export function keyFromEnv(name: KeyName): Keypair {
  if (!process.env[name] && existsSync(fromRoot(".env"))) process.loadEnvFile(fromRoot(".env"));
  const secret = process.env[name];
  if (!secret) throw new Error(`${name} is not set. Run \`pnpm setup:testnet\` first.`);
  return Keypair.fromSecret(secret);
}
