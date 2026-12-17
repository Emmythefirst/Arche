/**
 * An agent pays x402 endpoints under a new mandate: one payment goes through,
 * two are refused, and a replayed payment header buys nothing. Uses our own
 * facilitator unless X402_FACILITATOR_URL names a hosted one, to show how that
 * one responds.
 */
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  createMandate,
  decodePaymentResponseHeader,
  keyFromEnv,
  payingFetch,
  requireDeployment,
  ruleSigner,
  toStroops,
  writeDeployment,
} from "@arche/core";
import { createMerchant, hostedFacilitator } from "../agent/src/merchant.ts";
import { createFacilitator } from "../backend/src/facilitator.ts";

const owner = keyFromEnv("OWNER_SECRET");
const agent = keyFromEnv("AGENT_SECRET");
const merchant = keyFromEnv("MERCHANT_SECRET").publicKey();
const deployment = requireDeployment();

// An empty line in .env means "not set", so this is `||` and not `??`.
const hostedUrl = process.env.X402_FACILITATOR_URL || undefined;
const facilitatorName = hostedUrl ?? "arche (in process)";
const newFacilitator = () =>
  hostedUrl
    ? hostedFacilitator(hostedUrl, process.env.X402_FACILITATOR_API_KEY)
    : createFacilitator(keyFromEnv("FACILITATOR_SECRET").secret(), deployment.contracts.spendingLimitPolicy.id);

const body = () => ({ report: "test data" });
const routes = [
  { path: "/report", price: "$0.10", description: "A test report", body },
  { path: "/premium", price: "$0.75", description: "Above the mandate's per-payment max", body },
  // Paid to an address the mandate does not list.
  { path: "/elsewhere", price: "$0.10", description: "Another merchant", body, payTo: owner.publicKey() },
];

const servers: Server[] = [];
async function serve(): Promise<string> {
  const server = createMerchant(merchant, newFacilitator(), routes).listen(0);
  servers.push(server);
  await once(server, "listening");
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

try {
  const mandate = await createMandate(
    deployment,
    {
      name: "buy-reports",
      agentPublicKey: agent.rawPublicKey(),
      budget: toStroops("1"),
      maxPayment: toStroops("0.5"),
      recipients: [merchant],
      durationLedgers: 17_280,
    },
    owner,
  );
  console.log(`Mandate ${mandate.ruleId}: 1 USDC, max 0.5 per payment, one merchant`);
  console.log(`Facilitator: ${facilitatorName}`);

  let header: string | null = null;
  const capture: typeof fetch = (input, init) => {
    const request = new Request(input, init);
    header = request.headers.get("payment-signature") ?? header;
    return fetch(request);
  };
  const pay = payingFetch(ruleSigner(deployment, agent, mandate.ruleId), capture);
  const url = await serve();

  const response = await pay(`${url}/report`);
  const settlement = response.headers.get("payment-response");
  console.log(`/report: HTTP ${response.status} ${await response.text()}`);
  const challenge = response.headers.get("payment-required");
  if (challenge) console.log("Refused:", JSON.parse(Buffer.from(challenge, "base64").toString()).error);
  assert.equal(response.status, 200, "the payment inside the mandate must go through");
  const { transaction } = decodePaymentResponseHeader(settlement!);
  console.log(`paid: ${transaction}`);

  for (const path of ["/premium", "/elsewhere"]) {
    await assert.rejects(pay(`${url}${path}`), /Failed to create payment payload/);
    console.log(`${path}: refused by the account, nothing sent`);
  }

  // The same signed payment again: to the same server, then to one that has
  // never seen it, where only the ledger's memory can refuse it.
  for (const target of [url, await serve()]) {
    const replay: Response = await fetch(`${target}/report`, { headers: { "payment-signature": header! } });
    assert.equal(replay.status, 402);
    assert.doesNotMatch(await replay.text(), /test data/);
  }
  console.log("replayed payment header: refused by both servers");

  writeDeployment({
    ...deployment,
    evidence: {
      ...deployment.evidence,
      x402: { facilitator: facilitatorName, ruleId: mandate.ruleId, price: "0.10 USDC", transaction },
    },
  });
} finally {
  for (const server of servers) server.close();
}
