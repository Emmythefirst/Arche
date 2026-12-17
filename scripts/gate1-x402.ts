/**
 * Gate 1, part two: pays one x402 endpoint from the smart account, under the
 * agent rule, and records the transaction. Uses our own facilitator unless
 * X402_FACILITATOR_URL names a hosted one, to show how that one responds.
 */
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import {
  decodePaymentResponseHeader,
  keyFromEnv,
  payingFetch,
  requireDeployment,
  writeDeployment,
} from "@arche/core";
import { createMerchant, hostedFacilitator } from "../agent/src/merchant.ts";
import { createFacilitator } from "../backend/src/facilitator.ts";

const agent = keyFromEnv("AGENT_SECRET");
const merchant = keyFromEnv("MERCHANT_SECRET").publicKey();
const deployment = requireDeployment();
const { account, ed25519Verifier } = deployment.contracts;
const ruleId = Number(process.env.RULE_ID ?? 1);

// An empty line in .env means "not set", so this is `||` and not `??`.
const hostedUrl = process.env.X402_FACILITATOR_URL || undefined;
const facilitator = hostedUrl
  ? hostedFacilitator(hostedUrl, process.env.X402_FACILITATOR_API_KEY)
  : createFacilitator(
      keyFromEnv("FACILITATOR_SECRET").secret(),
      new Set([deployment.contracts.spendingLimitPolicy.id]),
    );
const facilitatorName = hostedUrl ?? "arche (in process)";

const server = createMerchant(merchant, facilitator, [
  { path: "/report", price: "$0.10", description: "A test report", body: () => ({ report: "test data" }) },
  // More than the rule's whole limit.
  { path: "/premium", price: "$6", description: "A costly report", body: () => ({ report: "test data" }) },
]).listen(0);
await once(server, "listening");
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

try {
  const pay = payingFetch({ account: account.id, verifier: ed25519Verifier.id, key: agent, ruleId });
  const response = await pay(`${url}/report`);
  const settlement = response.headers.get("payment-response");
  const challenge = response.headers.get("payment-required");

  console.log(`Facilitator: ${facilitatorName}`);
  console.log(`HTTP ${response.status}`);
  console.log(await response.text());
  if (challenge) console.log("Refused:", JSON.parse(Buffer.from(challenge, "base64").toString()).error);
  if (settlement) console.log("Settlement:", decodePaymentResponseHeader(settlement));

  if (response.status === 200 && settlement) {
    const { transaction } = decodePaymentResponseHeader(settlement);
    writeDeployment({
      ...deployment,
      gate1: { ...deployment.gate1, x402: { facilitator: facilitatorName, ruleId, price: "0.10 USDC", transaction } },
    });
  } else {
    process.exitCode = 1;
  }

  // The client cannot even build this payment: the account refuses to authorize it.
  await assert.rejects(pay(`${url}/premium`), /Failed to create payment payload/);
  console.log("6 USDC endpoint: refused by the account's spending limit, nothing sent");
} finally {
  server.close();
}
