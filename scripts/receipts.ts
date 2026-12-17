/** Reads any new payments from testnet and prints the account's receipts. */
import { keyFromEnv, requireDeployment } from "@arche/core";
import { indexPayments } from "../backend/src/indexer.ts";
import { buildReceipts } from "../backend/src/receipts.ts";
import { loadRegistry } from "../backend/src/registry.ts";
import { openStore } from "../backend/src/store.ts";

// Loads .env, which also sets up retries for the testnet servers.
keyFromEnv("OWNER_SECRET");
const deployment = requireDeployment();
const store = openStore();

try {
  await indexPayments(deployment, store);
  const receipts = buildReceipts(store, loadRegistry(), deployment.contracts.account.id);
  for (const receipt of receipts) {
    const link = receipt.txHash ? `\n      https://stellar.expert/explorer/testnet/tx/${receipt.txHash}` : "";
    const under = receipt.mandate.name ?? `rule ${receipt.mandate.ruleId}`;
    const why = receipt.reason ? ` ${receipt.reason}` : "";
    console.log(`${receipt.at.slice(0, 19)}  [${receipt.status}] ${receipt.text}${why} (${under})${link}`);
  }
  console.log(`\n${receipts.length} receipts for ${deployment.contracts.account.id}`);
} finally {
  store.disconnect();
}
