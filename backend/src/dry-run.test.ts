import assert from "node:assert/strict";
import { test } from "node:test";
import { dryRun } from "./dry-run.ts";

const base = {
  paused: false,
  frozen: false,
  agent: "Atlas",
  active: true,
  timeLeft: "18h left",
  listed: true,
  service: "Chainlens",
  amount: 4_000_000n,
  maxPayment: 10_000_000n,
  budget: 50_000_000n,
  spent: 34_000_000n,
};

test("allows a payment inside every limit", () => {
  assert.equal(dryRun(base).verdict, "allowed");
  assert.equal(dryRun({ ...base, amount: 10_000_000n, spent: 40_000_000n }).verdict, "allowed");
});

test("asks for approval when a limit the owner can overrule fails, and checks them all", () => {
  const { verdict, rules, firstBad } = dryRun({ ...base, amount: 24_000_000n, listed: false });
  assert.equal(verdict, "approval");
  assert.equal(firstBad, 2);
  assert.deepEqual(rules.map((rule) => rule.ok), [true, true, false, false, false]);
});

test("blocks outright when spending is stopped or the mandate has ended", () => {
  for (const change of [{ paused: true }, { frozen: true }, { active: false }]) {
    assert.equal(dryRun({ ...base, ...change }).verdict, "blocked");
  }
});

test("waits for an amount", () => {
  assert.equal(dryRun({ ...base, amount: null }).verdict, "no-amount");
});
