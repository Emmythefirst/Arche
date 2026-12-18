/**
 * Drives a running app's owner actions and checks on testnet that each takes
 * effect. The wallet path signs what Freighter would be handed, with the owner
 * key. Start the app first (`pnpm app`), then run this.
 */
import assert from "node:assert/strict";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import {
  NETWORK_PASSPHRASE,
  Rejected,
  keyFromEnv,
  prepare,
  requireDeployment,
  ruleSigner,
  toStroops,
  topUp,
  transfer,
} from "@arche/core";
import { startShops } from "../agent/src/shop-server.ts";
import { PRODUCTS, SHOPS } from "../agent/src/shops.ts";
import { createFacilitator } from "../backend/src/facilitator.ts";
import { purchase } from "../backend/src/purchase.ts";
import { openStore } from "../backend/src/store.ts";

const APP = process.env.ARCHE_APP_URL ?? "http://127.0.0.1:3000";
const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const merchant = keyFromEnv("MERCHANT_SECRET").publicKey();
const deployment = requireDeployment();
const account = deployment.contracts.account.id;
const step = (message: string) => console.log(`- ${message}`);

interface Reply {
  status: number;
  done?: boolean;
  id?: string;
  xdr?: string;
  error?: string;
}

async function post(body: unknown, origin = APP): Promise<Reply> {
  const response = await fetch(`${APP}/api/actions`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body),
  });
  return { status: response.status, ...((await response.json()) as object) };
}

/** An action signed as a wallet would: sign each transaction handed back. */
async function withWallet(type: string, params: Record<string, unknown>): Promise<number> {
  let reply = await post({ type, params, signer: owner.publicKey() });
  let signatures = 0;
  while (!reply.done) {
    assert.equal(reply.status, 200, reply.error);
    const transaction = TransactionBuilder.fromXdr(reply.xdr!, NETWORK_PASSPHRASE);
    transaction.sign(owner);
    signatures++;
    reply = await post({ id: reply.id, signedXdr: transaction.toXdr() });
  }
  return signatures;
}

async function inDemoMode(type: string, params: Record<string, unknown>): Promise<void> {
  const reply = await post({ type, params, signer: "demo" });
  assert.equal(reply.done, true, `${type}: ${reply.error}`);
}

/** The contract error an agent payment under `ruleId` meets now; null if none. */
async function refusal(ruleId: number): Promise<number | null> {
  try {
    await prepare(transfer(deployment.usdc, account, merchant, toStroops("0.05")), {
      source: owner,
      smartAccount: ruleSigner(deployment, agent, ruleId),
    });
    return null;
  } catch (error) {
    if (error instanceof Rejected) return error.code ?? -1;
    throw error;
  }
}

for (const path of ["/", "/app", "/app/mandates", "/app/activity", "/app/approvals", "/app/agents", "/app/dry-run", "/approve"]) {
  assert.equal((await fetch(APP + path)).status, 200, `${path} must load`);
}
assert.equal((await fetch(`${APP}/app/nothing-here`)).status, 404, "an unknown address must be a 404");
step("all screens load, each at its own address");

const name = `check-${Date.now() % 100_000}`;
const terms = {
  name,
  task: "Checking the app",
  agent: agent.publicKey(),
  budget: "1",
  maxPayment: "0.5",
  durationLedgers: 17_280,
  recipients: [merchant],
};
const signatures = await withWallet("create-mandate", terms);
const store = openStore();
const rule = store.rules(account).find((candidate) => candidate.name === name);
store.disconnect();
assert.ok(rule, "the app must record the mandate it created");
assert.equal(await refusal(rule.ruleId), null);
step(`created mandate ${rule.ruleId} with a wallet (${signatures} signatures); the agent can pay under it`);

await inDemoMode("pause", { paused: true });
assert.equal(await refusal(rule.ruleId), 5001);
await inDemoMode("pause", { paused: false });
assert.equal(await refusal(rule.ruleId), null);
step("stop all spending refuses the next payment on-chain; resume allows it again");

await withWallet("freeze", { agent: agent.publicKey(), frozen: true });
assert.equal(await refusal(rule.ruleId), 5002);
await withWallet("freeze", { agent: agent.publicKey(), frozen: false });
assert.equal(await refusal(rule.ruleId), null);
step("freeze agent refuses the next payment; unfreeze allows it again");

// A refused payment, approved through the app, then made by the app's own agent.
await topUp(deployment, owner, toStroops("5"));
const addresses = Object.fromEntries(SHOPS.map((shop) => [shop.id, keyFromEnv(shop.key).publicKey()]));
const shops = await startShops(
  addresses as Parameters<typeof startShops>[0],
  createFacilitator(keyFromEnv("FACILITATOR_SECRET").secret(), deployment.contracts.spendingLimitPolicy.id),
);
const records = openStore();
try {
  const url = shops.url + PRODUCTS.history.path;
  const blocked = await purchase({ deployment, store: records, agent, url, ruleId: rule.ruleId });
  assert.equal(blocked.status, "blocked");
  const request = records.requests(account).find((candidate) => candidate.ruleId === rule.ruleId);
  assert.ok(request, "the refusal must be filed for the owner");

  await withWallet("approve-request", { id: request.id });
  const approved = records.request(request.id)!;
  assert.equal(approved.status, "approved");
  assert.ok(approved.txHash, "the app's agent must have made the approved payment");
  const again = await post({ type: "approve-request", params: { id: request.id }, signer: "demo" });
  assert.equal(again.status, 400);
  const page = await (await fetch(`${APP}/api/requests/${request.id}`)).json();
  assert.equal(page.request.state, "approved");
  step(`approved ${request.url.split("/").at(-1)} once through the link's action; paid ${approved.txHash}; no second time`);
} finally {
  records.disconnect();
  shops.close();
}

const state = await (await fetch(`${APP}/api/state`)).json();
assert.equal(state.account, account);
assert.equal(state.agents[0].name, "Atlas");
assert.ok(state.mandates.some((mandate: { id: number }) => mandate.id === rule.ruleId));
assert.ok(state.receipts.length > 0);
step("the screens' snapshot shows the account, its mandate and receipts");

// What the server must not do.
const pause = { type: "pause", params: { paused: true } };
assert.equal((await post({ ...pause, signer: "demo" }, "http://evil.example")).status, 403);
assert.equal((await post({ ...pause, signer: Keypair.random().publicKey() })).status, 403);
const offered = await post({ ...pause, signer: owner.publicKey() });
const other = TransactionBuilder.fromXdr((await post({ ...pause, signer: owner.publicKey() })).xdr!, NETWORK_PASSPHRASE);
other.sign(owner);
assert.equal((await post({ id: offered.id, signedXdr: other.toXdr() })).status, 400);
assert.equal((await post({ type: "create-mandate", params: { ...terms, maxPayment: "2" }, signer: "demo" })).status, 400);
assert.equal((await post({ type: "end-mandate", params: { ruleId: 0 }, signer: "demo" })).status, 400);
assert.equal(await refusal(rule.ruleId), null);
step("refused: another website, another wallet, a swapped transaction, bad terms, ending the owner rule");

await inDemoMode("end-mandate", { ruleId: rule.ruleId, as: "done" });
assert.equal(await refusal(rule.ruleId), 3000);
step("marked done; the agent can no longer pay under it");
console.log("All app checks passed.");
