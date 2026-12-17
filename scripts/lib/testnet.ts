import { Asset, Horizon, Networks } from "@stellar/stellar-sdk";

/** Testnet only. There is deliberately no way to point these scripts at mainnet. */
export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";

/** Circle's testnet USDC. */
export const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");

export const horizon = new Horizon.Server(HORIZON_URL);
