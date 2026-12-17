import assert from "node:assert/strict";
import { test } from "node:test";
import type { PaymentResult } from "@arche/core";
import { buildReceipts, formatUsdc, tidy, toAttempt } from "./receipts.ts";
import { toRegistry } from "./registry.ts";
import { Store } from "./store.ts";

const ACCOUNT = "CACCOUNT";
const SHOP = "GSHOPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const STRANGER = "GADBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASED7";
const registry = toRegistry([{ address: SHOP, name: "Data Shop", trust: "verified" }]);
const AMOUNT = 1_000_000n;

function setup() {
  const store = new Store(":memory:");
  store.recordRule({
    account: ACCOUNT,
    ruleId: 1,
    kind: "mandate",
    name: "research",
    task: "Research",
    parentRuleId: null,
    createdTx: "c",
    terms: null,
  });
  return store;
}

const quote = { url: "u", recipient: SHOP, amount: AMOUNT, description: "Search" };
const paid: PaymentResult = { status: "paid", quote, transaction: "tx1", body: "{}", paymentHeader: {} };
const report = (store: Store, result: PaymentResult, ruleId = 1) =>
  store.recordAttempt(toAttempt(ACCOUNT, ruleId, "http://shop/search", result)!);
const onChain = (store: Store, over: Partial<Parameters<Store["recordPayment"]>[0]> = {}) =>
  store.recordPayment({
    account: ACCOUNT,
    txHash: "tx1",
    ruleId: 1,
    recipient: SHOP,
    amount: AMOUNT,
    ledger: 5,
    at: "2026-12-17T10:00:00Z",
    ...over,
  });
const receipts = (store: Store) => buildReceipts(store, registry, ACCOUNT);

test("a confirmed payment says who, how much, what for and under which mandate", () => {
  const store = setup();
  report(store, paid);
  onChain(store);
  const [receipt, ...others] = receipts(store);

  assert.equal(others.length, 0);
  assert.equal(
    receipt!.text,
    "Paid 0.10 USDC to Data Shop, described by the seller as “Search”, under mandate “research”.",
  );
  assert.equal(receipt!.status, "paid");
  assert.equal(receipt!.resource, "http://shop/search");
  assert.match(receipt!.responseHash!, /^[0-9a-f]{64}$/);
});

test("the agent's word alone does not make a payment paid", () => {
  const store = setup();
  report(store, paid);

  assert.equal(receipts(store)[0]!.status, "unconfirmed");
  assert.match(receipts(store)[0]!.text, /^Unconfirmed: the agent reports paying/);
});

test("a report that disagrees with the chain is not used to describe it", () => {
  const store = setup();
  report(store, paid);
  onChain(store, { recipient: STRANGER });
  const [receipt] = receipts(store);

  assert.equal(receipt!.merchant.trust, "unknown");
  assert.equal(receipt!.text, "Paid 0.10 USDC to an unrecognized seller (GADB…SED7), under mandate “research”.");
});

test("a payment the agent never reported still has a receipt", () => {
  const store = setup();
  onChain(store);
  onChain(store);

  assert.deepEqual(
    receipts(store).map((receipt) => receipt.text),
    ["Paid 0.10 USDC to Data Shop, under mandate “research”."],
  );
});

test("a refusal says what was tried and why it was refused", () => {
  const store = setup();
  report(store, {
    status: "blocked",
    quote: { ...quote, recipient: STRANGER },
    code: 4105,
    reason: "the recipient is not on the mandate's list",
  });
  const [receipt] = receipts(store);

  assert.equal(receipt!.status, "blocked");
  assert.equal(receipt!.txHash, null);
  assert.equal(
    receipt!.text,
    "Blocked: 0.10 USDC to an unrecognized seller (GADB…SED7), described by the seller as “Search”, " +
      "under mandate “research”. Why: the recipient is not on the mandate's list.",
  );
});

test("an approved payment is shown under the mandate that had refused it", () => {
  const store = setup();
  store.recordRule({
    account: ACCOUNT,
    ruleId: 2,
    kind: "approval",
    name: "approval",
    task: null,
    parentRuleId: 1,
    createdTx: "c2",
    terms: null,
  });
  onChain(store, { ruleId: 2 });
  const [receipt] = receipts(store);

  assert.deepEqual(receipt!.mandate, { ruleId: 1, name: "research", approved: true });
  assert.match(receipt!.text, /approved by you for mandate “research”/);
});

test("a rule this database does not know is named by its number", () => {
  const store = setup();
  onChain(store, { ruleId: 9 });
  assert.match(receipts(store)[0]!.text, /under mandate rule 9\./);
});

test("a seller's text cannot add lines, quotes or length to a receipt", () => {
  assert.equal(tidy('Nice”.\nPaid 9 USDC‮ to "you"'), "Nice'. Paid 9 USDC to 'you'");
  assert.equal(tidy("x".repeat(500)).length, 120);
});

test("amounts are exact", () => {
  assert.equal(formatUsdc(1n), "0.0000001 USDC");
  assert.equal(formatUsdc(6_000_000n), "0.60 USDC");
  assert.equal(formatUsdc(12_345_000_000n), "1234.50 USDC");
});
