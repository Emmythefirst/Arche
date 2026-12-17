import assert from "node:assert/strict";
import { test } from "node:test";
import { standing } from "./overview.ts";
import type { RuleRecord } from "./store.ts";

const rule: RuleRecord = {
  account: "C",
  ruleId: 1,
  kind: "mandate",
  name: "research",
  task: null,
  parentRuleId: null,
  createdTx: "t",
  createdAt: "2026-12-17T09:00:00Z",
  terms: { agent: "G", budget: "100", maxPayment: "60", recipients: [], validUntil: 500 },
};
const live = { validUntil: 500, spent: 40n, used: null };

test("is active up to its last ledger, with the contract's own count of spending", () => {
  assert.deepEqual(standing(rule, live, 500, 0n), { rule, status: "active", spent: 40n, secondsLeft: 0 });
  assert.equal(standing(rule, live, 380, 0n).secondsLeft, 600);
});

test("is expired after its last ledger", () => {
  assert.equal(standing(rule, live, 501, 0n).status, "expired");
});

test("once removed, shows what the chain saw it pay", () => {
  assert.deepEqual(standing(rule, null, 100, 25n), { rule, status: "ended", spent: 25n, secondsLeft: null });
});

test("an approval that has paid is used up", () => {
  const view = standing(rule, { validUntil: 500, spent: null, used: true }, 100, 0n);
  assert.equal(view.status, "used");
  assert.equal(view.spent, 100n);
});
