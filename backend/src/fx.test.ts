import assert from "node:assert/strict";
import { test } from "node:test";
import { exchangeRates, nairaRate } from "./fx.ts";

const reply = (body: unknown) => (async () => new Response(JSON.stringify(body))) as typeof fetch;
const down = (async () => {
  throw new Error("offline");
}) as typeof fetch;

test("reads the rate, keeps it, and falls back to it", async () => {
  assert.equal(await nairaRate(down, 0), null);
  assert.equal(await nairaRate(reply({ rates: { NGN: 1384.6 } }), 0), 1384.6);
  assert.equal(await nairaRate(reply({ rates: { NGN: 9 } }), 1000), 1384.6, "still fresh");
  assert.equal(await nairaRate(down, 24 * 60 * 60 * 1000), 1384.6, "stale is better than none");
});

test("keeps every positive rate in the reply and ignores the rest", async () => {
  // A year later than the other test, so nothing cached there is still fresh.
  const year = 365 * 24 * 60 * 60 * 1000;
  const rates = await exchangeRates(reply({ rates: { USD: 1, NGN: 1500, EUR: 0.92, BAD: "x", ZERO: 0, NEG: -2 } }), year);
  assert.deepEqual(rates, { USD: 1, NGN: 1500, EUR: 0.92 });
});
