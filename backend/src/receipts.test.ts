import assert from "node:assert/strict";
import { test } from "node:test";
import type { PaymentResult } from "@arche/core";
import { tidy, usd } from "./format.ts";
import { buildReceipts, toAttempt } from "./receipts.ts";
import { toRegistry } from "./registry.ts";
import { Store } from "./store.ts";

const ACCOUNT = "CACCOUNT";
const SHOP = "GSHOPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const STRANGER = "GADBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAASED7";
const registry = toRegistry([{ address: SHOP, name: "Data Shop", trust: "verified", sells: "Data" }]);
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
    createdAt: "2026-12-17T09:00:00Z",
    terms: { agent: "G", budget: "50000000", maxPayment: "10000000", recipients: [SHOP], validUntil: 9 },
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
const receipts = (store: Store) => buildReceipts(store, registry, ACCOUNT, () => "Atlas");

test("a confirmed payment says who, how much, what for and under which mandate", () => {
  const store = setup();
  report(store, paid);
  onChain(store);
  const [receipt, ...others] = receipts(store);

  assert.equal(others.length, 0);
  assert.equal(receipt!.text, "Atlas paid Data Shop $0.10 for Search.");
  assert.equal(receipt!.mandate.name, "research");
  assert.equal(receipt!.status, "paid");
  assert.equal(receipt!.resource, "http://shop/search");
  assert.match(receipt!.responseHash!, /^[0-9a-f]{64}$/);
});

test("the agent's word alone does not make a payment paid", () => {
  const store = setup();
  report(store, paid);

  assert.equal(receipts(store)[0]!.status, "unconfirmed");
  assert.match(receipts(store)[0]!.text, /^Atlas reports paying .* but the chain does not show it\.$/);
});

test("a report that disagrees with the chain is not used to describe it", () => {
  const store = setup();
  report(store, paid);
  onChain(store, { recipient: STRANGER });
  const [receipt] = receipts(store);

  assert.equal(receipt!.merchant.trust, "unknown");
  assert.equal(receipt!.text, "Atlas paid an unrecognized seller (GADB…SED7) $0.10.");
});

test("a payment the agent never reported still has a receipt", () => {
  const store = setup();
  onChain(store);
  onChain(store);

  assert.deepEqual(
    receipts(store).map((receipt) => receipt.text),
    ["Atlas paid Data Shop $0.10."],
  );
});

test("a refusal says what was tried and which limit refused it", () => {
  const cases = [
    [4105, "an unrecognized seller is not on this list", "unrecognized is not on this mandate’s list of services."],
    [4005, "", "$0.10 is over the $1.00 per-payment max."],
    [3221, "", "$0.00 + $0.10 would pass the $5.00 budget."],
    [5001, "", "All spending is paused. Nothing can pay."],
    [5002, "", "Atlas is frozen. Its payments are refused."],
  ] as const;
  for (const [code, , reason] of cases) {
    const store = setup();
    report(store, { status: "blocked", quote: { ...quote, recipient: STRANGER }, code, reason: "r" });
    const [receipt] = receipts(store);

    assert.equal(receipt!.status, "blocked");
    assert.equal(receipt!.txHash, null);
    assert.equal(receipt!.code, code);
    assert.equal(receipt!.reason, reason);
    assert.equal(receipt!.text, "Atlas tried to pay an unrecognized seller (GADB…SED7) $0.10 for Search.");
  }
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
    createdAt: "2026-12-17T09:30:00Z",
    terms: null,
  });
  onChain(store, { ruleId: 2 });
  const [receipt] = receipts(store);

  assert.deepEqual(receipt!.mandate, { ruleId: 1, name: "research", approved: true });
  assert.equal(receipt!.text, "The agent paid Data Shop $0.10. You approved this payment once.".replace("The agent", "Atlas"));
});

test("a rule this database does not know is named by its number", () => {
  const store = setup();
  onChain(store, { ruleId: 9 });
  assert.deepEqual(receipts(store)[0]!.mandate, { ruleId: 9, name: null, approved: false });
});

test("a seller's text cannot add lines, quotes or length to a receipt", () => {
  assert.equal(tidy('Nice”.\nPaid 9 USDC\u202e to "you"'), "Nice'. Paid 9 USDC to 'you'");
  assert.equal(tidy("x".repeat(500)).length, 80);
});

test("amounts are exact", () => {
  assert.equal(usd(1n), "$0.0000001");
  assert.equal(usd(6_000_000n), "$0.60");
  assert.equal(usd(12_345_000_000n), "$1,234.50");
});

test("money the owner sent out is not shown as something an agent paid", () => {
  const store = setup();
  onChain(store, { txHash: "agent-payment" });
  // The same kind of transfer event, but made by the owner (rule 0), and recorded as a withdrawal.
  onChain(store, { txHash: "owner-sends", ruleId: 0, recipient: STRANGER, amount: 2_000_000n });
  store.addWithdrawal({ txHash: "owner-sends", account: ACCOUNT, recipient: STRANGER, amount: 2_000_000n, at: "2026-12-17T10:00:00Z" });

  const receipts = buildReceipts(store, registry, ACCOUNT);
  assert.deepEqual(receipts.map((receipt) => receipt.txHash), ["agent-payment"]);
  assert.deepEqual(store.withdrawals(ACCOUNT).map((w) => [w.txHash, w.amount]), [["owner-sends", 2_000_000n]]);
  assert.deepEqual(store.withdrawals("COTHER"), []);
});

test("withdrawals are listed newest first, and recording one twice keeps one", () => {
  const store = new Store(":memory:");
  store.addWithdrawal({ txHash: "a", account: ACCOUNT, recipient: STRANGER, amount: 1n, at: "2026-12-17T10:00:00Z" });
  store.addWithdrawal({ txHash: "b", account: ACCOUNT, recipient: STRANGER, amount: 2n, at: "2026-12-17T11:00:00Z" });
  store.addWithdrawal({ txHash: "b", account: ACCOUNT, recipient: STRANGER, amount: 2n, at: "2026-12-17T11:00:00Z" });
  assert.deepEqual(store.withdrawals(ACCOUNT).map((w) => w.txHash), ["b", "a"]);
});
