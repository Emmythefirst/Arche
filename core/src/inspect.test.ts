import assert from "node:assert/strict";
import { test } from "node:test";
import { spentInWindow } from "./inspect.ts";

test("a spend stops counting exactly one window after it, as in the contract", () => {
  const history = [
    { amount: 5n, ledger_sequence: 100 },
    { amount: 3n, ledger_sequence: 150 },
  ];
  assert.equal(spentInWindow(history, 100, 150), 8n);
  assert.equal(spentInWindow(history, 100, 199), 8n);
  // The contract drops entries at or before `current - period`.
  assert.equal(spentInWindow(history, 100, 200), 3n);
  assert.equal(spentInWindow(history, 100, 250), 0n);
  assert.equal(spentInWindow([], 100, 250), 0n);
});
