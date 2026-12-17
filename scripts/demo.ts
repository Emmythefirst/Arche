/**
 * The story on testnet: the owner gives the agent a research mandate, the agent
 * spends inside it, is refused outside it, gets one payment approved, and the
 * owner stops it and ends the mandate. Each step is asserted, so a wrong
 * outcome fails.
 *
 * The owner's decisions are scripted here; the app asks a person. Uses our own
 * facilitator unless X402_FACILITATOR_URL names a hosted one.
 */
import assert from "node:assert/strict";
import {
  createApproval,
  createMandate,
  endMandate,
  freezeFlow,
  keyFromEnv,
  pauseFlow,
  requireDeployment,
  runFlow,
  toStroops,
  topUp,
  writeDeployment,
} from "@arche/core";
import type { PaymentResult } from "@arche/core";
import { hostedFacilitator } from "../agent/src/merchant.ts";
import { startShops } from "../agent/src/shop-server.ts";
import { PRODUCTS, SHOPS } from "../agent/src/shops.ts";
import { DEMO_MANDATE, STORY } from "../agent/src/story.ts";
import { createFacilitator } from "../backend/src/facilitator.ts";
import { usd } from "../backend/src/format.ts";
import { indexPayments } from "../backend/src/indexer.ts";
import { purchase } from "../backend/src/purchase.ts";
import { buildReceipts } from "../backend/src/receipts.ts";
import { loadRegistry } from "../backend/src/registry.ts";
import { openStore } from "../backend/src/store.ts";

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const addresses = Object.fromEntries(
  SHOPS.map((shop) => [shop.id, keyFromEnv(shop.key).publicKey()]),
) as Parameters<typeof startShops>[0];
const deployment = requireDeployment();
const account = deployment.contracts.account.id;
const store = openStore();

// An empty line in .env means "not set", so this is `||` and not `??`.
const hostedUrl = process.env.X402_FACILITATOR_URL || undefined;
const newFacilitator = () =>
  hostedUrl
    ? hostedFacilitator(hostedUrl, process.env.X402_FACILITATOR_API_KEY)
    : createFacilitator(keyFromEnv("FACILITATOR_SECRET").secret(), deployment.contracts.spendingLimitPolicy.id);

const servers: Awaited<ReturnType<typeof startShops>>[] = [];
async function serveShops(): Promise<string> {
  const shops = await startShops(addresses, newFacilitator());
  servers.push(shops);
  return shops.url;
}

const say = (message: string) => console.log(`\n${message}`);
type Paid = Extract<PaymentResult, { status: "paid" }>;
type Blocked = Extract<PaymentResult, { status: "blocked" }>;

/** Everything the agent tried, to hold the receipts against. */
const tried: string[] = [];

try {
  await topUp(deployment, owner, toStroops("10"));
  const url = await serveShops();

  say(`Owner: "${DEMO_MANDATE.task}. $5, at most $1 a payment, these four services, one day."`);
  const recipients = DEMO_MANDATE.shops.map((id) => addresses[id]);
  const terms = {
    name: "research-depin",
    agentPublicKey: agent.rawPublicKey(),
    budget: toStroops(DEMO_MANDATE.budget),
    maxPayment: toStroops(DEMO_MANDATE.maxPayment),
    recipients,
    durationLedgers: DEMO_MANDATE.durationLedgers,
  };
  const mandate = await createMandate(deployment, terms, owner);
  console.log(`  mandate is rule ${mandate.ruleId}: ${mandate.tx}`);
  store.recordRule({
    account,
    ruleId: mandate.ruleId,
    kind: "mandate",
    name: terms.name,
    task: DEMO_MANDATE.task,
    parentRuleId: null,
    createdTx: mandate.tx,
    createdAt: new Date().toISOString(),
    terms: {
      agent: agent.publicKey(),
      budget: String(terms.budget),
      maxPayment: String(terms.maxPayment),
      recipients,
      validUntil: mandate.validUntil,
    },
  });

  const buy = async (path: string, ruleId = mandate.ruleId, approved = false) => {
    const target = url + path;
    const result = await purchase({ deployment, store, agent, url: target, ruleId, approved });
    if (result.status === "paid") console.log(`  ${path}: paid ${usd(result.quote.amount)}  ${result.transaction}`);
    else if (result.status === "blocked") console.log(`  ${path}: BLOCKED ${usd(result.quote.amount)}: ${result.reason}`);
    else console.log(`  ${path}: ${result.status}`);
    if (result.status !== "free") tried.push(`${result.status} ${target} ${result.quote?.amount}`);
    return result;
  };
  const blockedWith = async (path: string, code: number) => {
    const result = await buy(path);
    assert.equal(result.status, "blocked");
    assert.equal((result as Blocked).code, code);
  };

  say("Agent starts the task:");
  let last: { path: string; result: Paid } | undefined;
  for (const step of STORY) {
    const result = await buy(step.path);
    assert.equal(result.status, step.expect, step.path);
    if (result.status === "paid") last = { path: step.path, result };
  }

  say("Someone resends the agent's last payment to a server that has never seen it:");
  // At once: a signature lasts about a minute, and an expired one would be
  // refused for that reason instead.
  console.log("  (the x402 library logs the refusal on the next line)");
  const replay = await fetch((await serveShops()) + last!.path, { headers: last!.result.paymentHeader });
  assert.equal(replay.status, 402);
  assert.doesNotMatch(await replay.text(), /test data/);
  console.log("  refused, nothing delivered");

  const asked = store.requests(account).filter((request) => request.ruleId === mandate.ruleId);
  const history = asked.find((request) => request.url.endsWith(PRODUCTS.history.path))!;
  say(`Owner approves ${usd(history.amount)} for the full history, once (scripted):`);
  store.moveRequest(history.id, "pending", "approving", new Date().toISOString());
  const approval = await createApproval(
    deployment,
    { agentPublicKey: agent.rawPublicKey(), recipient: history.recipient, amount: history.amount, durationLedgers: 180 },
    owner,
  );
  console.log(`  approval is rule ${approval.ruleId}: ${approval.tx}`);
  store.recordRule({
    account,
    ruleId: approval.ruleId,
    kind: "approval",
    name: "approval",
    task: null,
    parentRuleId: mandate.ruleId,
    createdTx: approval.tx,
    createdAt: new Date().toISOString(),
    terms: {
      agent: agent.publicKey(),
      budget: String(history.amount),
      maxPayment: String(history.amount),
      recipients: [history.recipient],
      validUntil: approval.validUntil,
    },
  });
  const approvedPayment = (await buy(PRODUCTS.history.path, approval.ruleId, true)) as Paid;
  assert.equal(approvedPayment.status, "paid");
  store.moveRequest(history.id, "approving", "approved", new Date().toISOString());
  store.setRequestOutcome(history.id, approval.ruleId, approvedPayment.transaction);

  say("Agent tries to use the same approval again:");
  assert.equal((await buy(PRODUCTS.history.path, approval.ruleId, true)).status, "blocked");

  const owned = owner.publicKey();
  say("Owner presses pause: everything stops, in one transaction.");
  const paused = await runFlow(pauseFlow(deployment, true, owned), owner);
  await blockedWith(PRODUCTS.uptime.path, 5001);
  await runFlow(pauseFlow(deployment, false, owned), owner);

  say("Owner freezes this agent only:");
  const frozen = await runFlow(freezeFlow(deployment, agent.rawPublicKey(), true, owned), owner);
  await blockedWith(PRODUCTS.uptime.path, 5002);
  await runFlow(freezeFlow(deployment, agent.rawPublicKey(), false, owned), owner);

  say("Owner marks the task done:");
  const ended = await endMandate(deployment, mandate.ruleId, owner);
  store.close(account, mandate.ruleId, "done");
  console.log(`  ended: ${ended.hash}`);
  await blockedWith(PRODUCTS.uptime.path, 3000);

  say("Receipts, read back from the chain and from what the agent reported:");
  await indexPayments(deployment, store);
  const mine = buildReceipts(store, loadRegistry(), account, () => "Atlas").filter(
    (receipt) => receipt.mandate.ruleId === mandate.ruleId,
  );
  for (const receipt of mine) console.log(`  ${receipt.text}${receipt.reason ? ` ${receipt.reason}` : ""}`);

  // One receipt for each thing the agent tried, saying the same about it.
  assert.deepEqual(mine.map((receipt) => `${receipt.status} ${receipt.resource} ${receipt.amount}`).sort(), tried.sort());
  assert.equal(mine.filter((receipt) => receipt.mandate.approved).length, 2, "the approved payment and its retry");

  const paid = STORY.flatMap((step) => (step.expect === "paid" ? [step.path] : []));
  writeDeployment({
    ...deployment,
    evidence: {
      ...deployment.evidence,
      demo: {
        facilitator: hostedUrl ?? "arche (in process)",
        mandateCreated: mandate.tx,
        payments: mine.flatMap((receipt) =>
          receipt.status === "paid" && paid.includes(new URL(receipt.resource!).pathname)
            ? [{ path: new URL(receipt.resource!).pathname, transaction: receipt.txHash }]
            : [],
        ),
        approvalCreated: approval.tx,
        approvedPayment: approvedPayment.transaction,
        paused: paused.hash,
        agentFrozen: frozen.hash,
        mandateEnded: ended.hash,
      },
    },
  });
  console.log("\nDemo finished. Recorded in deployments/testnet.json");
} finally {
  for (const server of servers) server.close();
  store.disconnect();
}
