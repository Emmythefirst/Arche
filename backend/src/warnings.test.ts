import assert from "node:assert/strict";
import { test } from "node:test";
import type { Receipt } from "./receipts.ts";
import { findWarnings } from "./warnings.ts";
import type { WatchedMandate } from "./warnings.ts";

const NOW = Date.parse("2026-12-17T12:00:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

function receipt(minutesAgo: number, over: Partial<Receipt> = {}): Receipt {
  return {
    status: "paid",
    at: ago(minutesAgo),
    mandate: { ruleId: 1, name: "research", approved: false },
    merchant: { address: "GSHOP", name: "Chainlens", trust: "verified" },
    amount: 4_000_000n,
    txHash: "t",
    resource: "/emissions",
    requestHash: null,
    responseHash: null,
    purpose: null,
    code: null,
    reason: null,
    text: "",
    ...over,
  };
}

const mandate: WatchedMandate = {
  ruleId: 1,
  task: "Research",
  agent: "Atlas",
  budget: 50_000_000n,
  spent: 34_000_000n,
  createdAt: ago(336),
  secondsLeft: 66_240,
};
const kinds = (receipts: Receipt[], mandates: WatchedMandate[] = []) =>
  findWarnings(receipts, mandates, () => "Atlas", NOW).map((w) => w.kind);

test("notices the same purchase made again within ten minutes", () => {
  const [warning] = findWarnings([receipt(20), receipt(18), receipt(16)], [], () => "Atlas", NOW);
  assert.equal(warning!.body, "Chainlens was paid $0.40 3 times in 4 minutes for what looks like the same thing.");
  assert.deepEqual(kinds([receipt(60), receipt(20)]), []);
  assert.deepEqual(kinds([receipt(20), receipt(19, { resource: "/other" })]), []);
});

test("notices a seller that is not recognized, once", () => {
  const stranger = { merchant: { address: "GX", name: "quickstats.xyz", trust: "unknown" as const }, status: "blocked" as const };
  const found = findWarnings([receipt(10, stranger), receipt(5, stranger)], [], () => "Atlas", NOW);
  assert.equal(found.filter((w) => w.kind === "Unfamiliar service").length, 1);
  assert.match(found[0]!.body, /^Atlas tried to pay quickstats\.xyz, .* It was blocked\.$/);
});

test("notices two refusals within the hour", () => {
  const blocked = { status: "blocked" as const };
  assert.deepEqual(kinds([receipt(50, blocked), receipt(5, blocked)]), ["Repeated refusals"]);
  assert.deepEqual(kinds([receipt(90, blocked), receipt(5, blocked)]), []);
});

test("notices spending far faster than before", () => {
  const usual = [receipt(600, { resource: "a" }), receipt(400, { resource: "b" }), receipt(200, { resource: "c" })];
  const burst = receipt(5, { amount: 40_000_000n, resource: "d" });
  assert.deepEqual(kinds([...usual, burst], [mandate]).filter((k) => k === "Spending pace"), ["Spending pace"]);
  assert.deepEqual(kinds([...usual, receipt(5, { amount: 1n })], [mandate]).filter((k) => k === "Spending pace"), []);
});

test("forecasts a budget that will not last to the deadline", () => {
  const [warning] = findWarnings([], [mandate], () => "Atlas", NOW);
  assert.equal(warning!.body, "At this pace the $5.00 budget runs out in about 2h 38m, well before the deadline.");
  assert.deepEqual(kinds([], [{ ...mandate, secondsLeft: 3_600 }]), []);
  assert.deepEqual(kinds([], [{ ...mandate, createdAt: ago(2) }]), []);
});
