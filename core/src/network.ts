import { Asset, Networks, rpc, Horizon } from "@stellar/stellar-sdk";

/** Testnet only. There is deliberately no setting that points at mainnet. */
export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";

/** Circle's testnet USDC, and the Stellar Asset Contract that wraps it. */
export const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
export const USDC_CONTRACT = USDC.contractId(NETWORK_PASSPHRASE);

export const horizon = new Horizon.Server(HORIZON_URL);
export const rpcServer = new rpc.Server(RPC_URL);

/** Converts "1.5" USDC to the 15_000_000 units contracts work in. */
export function toStroops(amount: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount);
  if (!match) throw new Error(`Not a valid amount: ${amount}`);
  return BigInt(match[1]!) * 10_000_000n + BigInt((match[2] ?? "").padEnd(7, "0"));
}
