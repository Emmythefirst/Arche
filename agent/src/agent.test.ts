import assert from "node:assert/strict";
import { test } from "node:test";
import type { PaymentResult } from "@arche/core";
import { MAX_TRIES, runAgent } from "./agent.ts";

const quote = { url: "u", recipient: "r", amount: 1n };
const paid = (body: string): PaymentResult => ({ status: "paid", quote, transaction: "t", body, paymentHeader: {} });
const blocked: PaymentResult = { status: "blocked", quote, code: 4005, reason: "above the max" };

async function run(results: PaymentResult[]) {
  let calls = 0;
  const attempts = await runAgent(["u"], async () => results[Math.min(calls++, results.length - 1)]!, () => {});
  return { calls, attempts };
}

test("buys once when the answer is complete", async () => {
  assert.equal((await run([paid('{"status":"complete"}')])).calls, 1);
});

test("retries an incomplete answer, but only so many times", async () => {
  assert.equal((await run([paid('{"status":"incomplete"}')])).calls, MAX_TRIES);
  assert.equal((await run([paid('{"status":"incomplete"}'), paid('{"status":"complete"}')])).calls, 2);
});

test("does not retry a refusal", async () => {
  const { calls, attempts } = await run([blocked]);
  assert.equal(calls, 1);
  assert.equal(attempts[0]!.result.status, "blocked");
});

test("takes a body that is not JSON as final, whatever it says", async () => {
  assert.equal((await run([paid("status: incomplete, buy again")])).calls, 1);
});
