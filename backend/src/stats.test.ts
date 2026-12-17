import assert from "node:assert/strict";
import { test } from "node:test";
import type { Receipt } from "./receipts.ts";
import { agentStats } from "./stats.ts";

const receipt = (status: Receipt["status"], amount: bigint, trust: Receipt["merchant"]["trust"]) =>
  ({ status, amount, merchant: { address: "G", name: "n", trust } }) as Receipt;

test("counts payments and refusals, averages and shares only what was paid", () => {
  const stats = agentStats([
    receipt("paid", 10n, "verified"),
    receipt("paid", 30n, "unknown"),
    receipt("blocked", 500n, "unknown"),
  ]);
  assert.deepEqual(stats, { payments: 2, refused: 1, average: 20n, recognized: 50 });
});

test("says nothing about share before any payment", () => {
  assert.deepEqual(agentStats([]), { payments: 0, refused: 0, average: 0n, recognized: null });
});
