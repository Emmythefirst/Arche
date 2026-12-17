import assert from "node:assert/strict";
import { test } from "node:test";
import { retrying } from "./net.ts";
import { HORIZON_URL, RPC_URL } from "./network.ts";

/** A transport that fails as told before it answers. */
function flaky(...failures: (Error | number)[]) {
  const calls = { count: 0 };
  const transport: typeof fetch = async () => {
    const failure = failures[calls.count++];
    if (failure instanceof Error) throw failure;
    return new Response("ok", { status: failure ?? 200 });
  };
  return { calls, fetch: retrying(transport, async () => {}) };
}

const dropped = new TypeError("fetch failed");

test("retries a dropped or refused-as-busy request to a testnet server", async () => {
  const { calls, fetch } = flaky(dropped, 503);
  assert.equal((await fetch(HORIZON_URL)).status, 200);
  assert.equal(calls.count, 3);
});

test("gives up after four tries", async () => {
  const { calls, fetch } = flaky(dropped, dropped, dropped, dropped, dropped);
  await assert.rejects(fetch(RPC_URL), dropped);
  assert.equal(calls.count, 4);
});

test("hands back an ordinary error response without retrying", async () => {
  const { calls, fetch } = flaky(404);
  assert.equal((await fetch(HORIZON_URL)).status, 404);
  assert.equal(calls.count, 1);
});

test("never sends a request to a shop twice", async () => {
  const { calls, fetch } = flaky(dropped);
  await assert.rejects(fetch("http://127.0.0.1:4000/search"), dropped);
  assert.equal(calls.count, 1);
});
