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

test("gives up after six tries", async () => {
  const { calls, fetch } = flaky(dropped, dropped, dropped, dropped, dropped, dropped, dropped);
  await assert.rejects(fetch(RPC_URL), dropped);
  assert.equal(calls.count, 6);
});

/** Never answers until its signal gives up on it. */
const silent: typeof fetch = (_input, init) =>
  new Promise((_resolve, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason)));

test("sends again a request that gets no reply, unless the caller gave up", async () => {
  let calls = 0;
  const answersSecondTime = retrying(
    (input, init) => (calls++ === 0 ? silent(input, init) : Promise.resolve(new Response("ok"))),
    async () => {},
    20,
  );
  // A timer keeps the test alive: the abort timers do not.
  const alive = setTimeout(() => {}, 2_000);
  assert.equal((await answersSecondTime(RPC_URL)).status, 200);
  assert.equal(calls, 2);

  calls = 1;
  const caller = new AbortController();
  const waiting = retrying(
    (input, init) => {
      calls++;
      return silent(input, init);
    },
    async () => {},
    5_000,
  )(RPC_URL, { signal: caller.signal });
  caller.abort();
  await assert.rejects(waiting);
  assert.equal(calls, 2);
  clearTimeout(alive);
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

test("retries a reply that is cut off or empty", async () => {
  const cutOff = () =>
    new Response(new ReadableStream({ start: (stream) => stream.error(new TypeError("terminated")) }));
  const replies = [cutOff(), new Response(""), new Response('{"ok":true}')];
  let calls = 0;
  const fetch = retrying(async () => replies[calls++]!, async () => {});

  assert.deepEqual(await (await fetch(RPC_URL)).json(), { ok: true });
  assert.equal(calls, 3);
});

test("retries the RPC's queue-full reply, and hands back its other errors", async () => {
  const full = () => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32004, message: "preflight queue full; retry later" } }));
  const refused = () => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "bad transaction" } }));

  let calls = 0;
  const replies = [full(), full(), new Response('{"result":{}}')];
  const busy = retrying(async () => replies[calls++]!, async () => {});
  assert.deepEqual(await (await busy(RPC_URL)).json(), { result: {} });
  assert.equal(calls, 3);

  calls = 0;
  const final = retrying(async () => (calls++, refused()), async () => {});
  assert.equal((await (await final(RPC_URL)).json()).error.code, -32602);
  assert.equal(calls, 1);
});
