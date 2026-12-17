import assert from "node:assert/strict";
import { test } from "node:test";
import { REQUEST_MINUTES, fileRequest, requestState } from "./requests.ts";
import { Store } from "./store.ts";

const refused = { account: "C", ruleId: 1, recipient: "G", amount: 24n, url: "u", description: "history", code: 4005 };
const NOW = Date.parse("2026-12-17T10:00:00Z");

test("files a refusal the owner could overrule, once", () => {
  const store = new Store(":memory:");
  const first = fileRequest(store, refused, NOW)!;

  assert.equal(requestState(first, NOW), "pending");
  assert.equal(first.id.length, 22);
  assert.equal(fileRequest(store, refused, NOW + 1000)!.id, first.id);
  assert.equal(store.requests("C").length, 1);
});

test("files nothing for a pause, a freeze or an ended mandate", () => {
  const store = new Store(":memory:");
  for (const code of [5001, 5002, 3000, 3002, 4206, undefined]) {
    assert.equal(fileRequest(store, { ...refused, code }, NOW), undefined);
  }
  assert.equal(store.requests("C").length, 0);
});

test("lapses, and a new attempt files a new one", () => {
  const store = new Store(":memory:");
  const first = fileRequest(store, refused, NOW)!;
  const later = NOW + REQUEST_MINUTES * 60_000;

  assert.equal(requestState(store.request(first.id)!, later), "expired");
  assert.notEqual(fileRequest(store, refused, later)!.id, first.id);
});

test("gives up on an approval left half done", () => {
  const store = new Store(":memory:");
  const { id } = fileRequest(store, refused, NOW)!;
  store.moveRequest(id, "pending", "approving", new Date(NOW).toISOString());

  assert.equal(requestState(store.request(id)!, NOW + 60_000), "approving");
  assert.equal(requestState(store.request(id)!, NOW + 6 * 60_000), "expired");
});

test("can be taken only once, which is what makes the link single use", () => {
  const store = new Store(":memory:");
  const { id } = fileRequest(store, refused, NOW)!;
  const at = new Date(NOW).toISOString();

  assert.equal(store.moveRequest(id, "pending", "approving", at), true);
  assert.equal(store.moveRequest(id, "pending", "approving", at), false);
  assert.equal(store.moveRequest(id, "pending", "rejected", at), false);
  assert.equal(store.moveRequest(id, "approving", "approved", at), true);
  store.setRequestOutcome(id, 7, "tx");
  assert.deepEqual(
    [store.request(id)!.status, store.request(id)!.approvalRuleId, store.request(id)!.txHash, store.request(id)!.amount],
    ["approved", 7, "tx", 24n],
  );
});
