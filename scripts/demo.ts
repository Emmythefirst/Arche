/**
 * The story on testnet: the owner gives an agent a research mandate, the agent
 * spends inside it, is blocked outside it, gets one payment approved, and the
 * owner ends the mandate. Each step is asserted, so a wrong outcome fails.
 *
 * The owner's decisions are scripted here; the app will ask a person. Uses our
 * own facilitator unless X402_FACILITATOR_URL names a hosted one.
 */
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  createApproval,
  createMandate,
  endMandate,
  freezeFlow,
  pauseFlow,
  runFlow,
  keyFromEnv,
  payUrl,
  requireDeployment,
  ruleSigner,
  toStroops,
  topUp,
  writeDeployment,
} from "@arche/core";
import type { PaymentResult } from "@arche/core";
import { runAgent } from "../agent/src/agent.ts";
import type { Attempt } from "../agent/src/agent.ts";
import { createMerchant, hostedFacilitator } from "../agent/src/merchant.ts";
import { shopRoutes } from "../agent/src/shops.ts";
import { createFacilitator } from "../backend/src/facilitator.ts";
import { indexPayments } from "../backend/src/indexer.ts";
import { buildReceipts, toAttempt } from "../backend/src/receipts.ts";
import { loadRegistry } from "../backend/src/registry.ts";
import { openStore } from "../backend/src/store.ts";

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const shops = {
  data: keyFromEnv("MERCHANT_SECRET").publicKey(),
  reports: keyFromEnv("REPORTS_MERCHANT_SECRET").publicKey(),
  unlisted: keyFromEnv("UNLISTED_MERCHANT_SECRET").publicKey(),
};
const deployment = requireDeployment();
const account = deployment.contracts.account.id;
const store = openStore();

// An empty line in .env means "not set", so this is `||` and not `??`.
const hostedUrl = process.env.X402_FACILITATOR_URL || undefined;
const newFacilitator = () =>
  hostedUrl
    ? hostedFacilitator(hostedUrl, process.env.X402_FACILITATOR_API_KEY)
    : createFacilitator(keyFromEnv("FACILITATOR_SECRET").secret(), deployment.contracts.spendingLimitPolicy.id);

const servers: Server[] = [];
async function serveShops(): Promise<string> {
  const server = createMerchant(shops.data, newFacilitator(), shopRoutes(shops)).listen(0);
  servers.push(server);
  await once(server, "listening");
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const usdc = (amount: bigint) => `${(Number(amount) / 1e7).toFixed(2)} USDC`;
const say = (message: string) => console.log(`\n${message}`);

function describe({ url, result }: Attempt) {
  const path = new URL(url).pathname;
  if (result.status === "paid") console.log(`  ${path}: paid ${usdc(result.quote.amount)}  ${result.transaction}`);
  else if (result.status === "blocked") console.log(`  ${path}: BLOCKED, ${usdc(result.quote.amount)}: ${result.reason}`);
  else if (result.status === "failed") console.log(`  ${path}: failed: ${result.reason}`);
  else console.log(`  ${path}: free`);
}

const statuses = (attempts: Attempt[], url: string) =>
  attempts.filter((attempt) => attempt.url === url).map((attempt) => attempt.result.status);

function paidTransaction(result: PaymentResult): string {
  assert.equal(result.status, "paid");
  return (result as Extract<PaymentResult, { status: "paid" }>).transaction;
}

try {
  await topUp(deployment, owner, toStroops("5"));
  const url = await serveShops();

  say('Owner: "Research DePIN projects. 1 USDC, at most 0.50 a payment, these two shops, one day."');
  const mandate = await createMandate(
    deployment,
    {
      name: "research-depin",
      agentPublicKey: agent.rawPublicKey(),
      budget: toStroops("1"),
      maxPayment: toStroops("0.5"),
      recipients: [shops.data, shops.reports],
      durationLedgers: 17_280,
    },
    owner,
  );
  console.log(`  mandate "research-depin" is rule ${mandate.ruleId}: ${mandate.tx}`);
  store.recordRule({
    account,
    ruleId: mandate.ruleId,
    kind: "mandate",
    name: "research-depin",
    task: "Research DePIN projects",
    parentRuleId: null,
    createdTx: mandate.tx,
    terms: {
      agent: agent.publicKey(),
      budget: String(toStroops("1")),
      maxPayment: String(toStroops("0.5")),
      recipients: [shops.data, shops.reports],
      validUntil: mandate.validUntil,
    },
  });

  // Every attempt is recorded, the refused ones included.
  const tried: string[] = [];
  const buy = async (target: string, ruleId = mandate.ruleId) => {
    const result = await payUrl(target, ruleSigner(deployment, agent, ruleId), agent);
    const attempt = toAttempt(account, ruleId, target, result);
    if (attempt) store.recordAttempt(attempt);
    if (result.status !== "free") tried.push(`${result.status} ${target} ${result.quote?.amount}`);
    return result;
  };

  say("Agent starts the task:");
  const paths = ["/search", "/profile", "/deep-report", "/tips", "/live-feed"];
  const attempts = await runAgent(paths.map((path) => url + path), buy, describe);
  assert.deepEqual(statuses(attempts, `${url}/search`), ["paid"]);
  assert.deepEqual(statuses(attempts, `${url}/profile`), ["paid"]);
  assert.deepEqual(statuses(attempts, `${url}/deep-report`), ["blocked"]);
  assert.deepEqual(statuses(attempts, `${url}/tips`), ["blocked"]);
  assert.deepEqual(statuses(attempts, `${url}/live-feed`), ["paid", "paid", "paid"]);

  say("Someone resends the agent's last payment to a server that has never seen it:");
  const last = attempts.findLast((attempt) => attempt.result.status === "paid")!;
  const { paymentHeader } = last.result as Extract<PaymentResult, { status: "paid" }>;
  console.log("  (the x402 library logs the refusal on the next line)");
  const replay = await fetch((await serveShops()) + new URL(last.url).pathname, { headers: paymentHeader });
  assert.equal(replay.status, 402);
  assert.doesNotMatch(await replay.text(), /results/);
  console.log("  refused, nothing delivered");

  const refusal = (path: string) => {
    const { result } = attempts.find((attempt) => attempt.url === url + path)!;
    assert.equal(result.status, "blocked");
    return result as Extract<PaymentResult, { status: "blocked" }>;
  };
  assert.equal(refusal("/tips").code, 4105);
  const { quote, code } = refusal("/deep-report");
  assert.equal(code, 4005);

  say(`Owner approves ${usdc(quote.amount)} to the report shop, once (scripted):`);
  const approval = await createApproval(
    deployment,
    { agentPublicKey: agent.rawPublicKey(), recipient: quote.recipient, amount: quote.amount, durationLedgers: 120 },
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
    terms: {
      agent: agent.publicKey(),
      budget: String(quote.amount),
      maxPayment: String(quote.amount),
      recipients: [quote.recipient],
      validUntil: approval.validUntil,
    },
  });
  const approved = await buy(quote.url, approval.ruleId);
  describe({ url: quote.url, result: approved });
  const approvedTransaction = paidTransaction(approved);

  say("Agent tries to use the same approval again:");
  const again = await buy(quote.url, approval.ruleId);
  describe({ url: quote.url, result: again });
  assert.equal(again.status, "blocked");

  const owned = owner.publicKey();
  const blockedWith = async (code: number) => {
    const result = await buy(`${url}/search`);
    describe({ url: `${url}/search`, result });
    assert.equal(result.status, "blocked");
    assert.equal((result as Extract<PaymentResult, { status: "blocked" }>).code, code);
  };

  say("Owner presses pause: everything stops, in one transaction.");
  const paused = await runFlow(pauseFlow(deployment, true, owned), owner);
  await blockedWith(5001);
  await runFlow(pauseFlow(deployment, false, owned), owner);

  say("Owner freezes this agent only:");
  const frozen = await runFlow(freezeFlow(deployment, agent.rawPublicKey(), true, owned), owner);
  await blockedWith(5002);
  await runFlow(freezeFlow(deployment, agent.rawPublicKey(), false, owned), owner);

  say("Owner ends the mandate:");
  const ended = await endMandate(deployment, mandate.ruleId, owner);
  console.log(`  ended: ${ended.hash}`);
  const late = await buy(`${url}/search`);
  describe({ url: `${url}/search`, result: late });
  assert.equal(late.status, "blocked");

  say("Receipts, read back from the chain and from what the agent reported:");
  await indexPayments(deployment, store);
  const mine = buildReceipts(store, loadRegistry(), account).filter(
    (receipt) => receipt.mandate.ruleId === mandate.ruleId,
  );
  for (const receipt of mine) console.log(`  ${receipt.text}`);

  // One receipt for each thing the agent tried, saying the same about it.
  assert.deepEqual(mine.map((receipt) => `${receipt.status} ${receipt.resource} ${receipt.amount}`).sort(), tried.sort());
  assert.equal(mine.filter((receipt) => receipt.mandate.approved).length, 2, "the approved payment and its retry");

  writeDeployment({
    ...deployment,
    evidence: {
      ...deployment.evidence,
      demo: {
        facilitator: hostedUrl ?? "arche (in process)",
        mandateCreated: mandate.tx,
        payments: attempts.flatMap(({ url, result }) =>
          result.status === "paid" ? [{ path: new URL(url).pathname, transaction: result.transaction }] : [],
        ),
        approvalCreated: approval.tx,
        approvedPayment: approvedTransaction,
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
