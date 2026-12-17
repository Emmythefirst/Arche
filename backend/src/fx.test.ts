import assert from "node:assert/strict";
import { test } from "node:test";
import { nairaRate } from "./fx.ts";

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
