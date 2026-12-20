import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { toRegistry } from "../registry.ts";
import { Store } from "../store.ts";
import { AssistantError, pay, proposeMandate } from "./assistant.ts";
import type { AssistantContext, Draft } from "./assistant.ts";

function context(): AssistantContext {
  return {
    deployment: { contracts: { account: { id: "CACCOUNT", owner: "GOWNER" } } } as AssistantContext["deployment"],
    store: new Store(":memory:"),
    agent: Keypair.random(),
    feeSource: Keypair.random(),
    clientName: "Claude",
    registry: toRegistry([{ address: "GSHOP", name: "Chainlens", trust: "verified", sells: "Data" }]),
    shopsUrl: async () => "http://127.0.0.1:4000",
    appUrl: "http://localhost:3000",
  };
}

const draft: Draft = { task: "Weekly digest", budget: "2", maxPerPayment: "0.5", hours: 24, services: ["chainlens"] };

test("a proposal is only a record waiting for the owner", () => {
  const assistant = context();
  const result = proposeMandate(assistant, draft);
  const [proposal] = assistant.store.proposals("CACCOUNT");

  assert.match(result.next, /does nothing yet/);
  assert.equal(result.reviewLink, `http://localhost:3000/app/mandates?draft=${assistant.store.proposals("CACCOUNT")[0]!.id}`);
  assert.equal(proposal!.status, "pending");
  assert.deepEqual([proposal!.budget, proposal!.maxPayment, proposal!.durationLedgers], [20_000_000n, 5_000_000n, 17_280]);
  assert.deepEqual(proposal!.recipients, ["GSHOP"]);
  assert.equal(assistant.store.rules("CACCOUNT").length, 0, "no rule exists until the owner signs one");
});

test("a proposal with unusable terms is turned down", () => {
  const assistant = context();
  for (const change of [
    { budget: "0" },
    { budget: "lots" },
    { maxPerPayment: "3" },
    { hours: 9999 },
    { services: ["Unknown Co"] },
    { services: [] },
    { task: " \n " },
  ]) {
    assert.throws(() => proposeMandate(assistant, { ...draft, ...change }), AssistantError);
  }
  assert.equal(assistant.store.proposals("CACCOUNT").length, 0);
});

test("proposals cannot pile up without end", () => {
  const assistant = context();
  for (let i = 0; i < 5; i++) proposeMandate(assistant, draft);
  assert.throws(() => proposeMandate(assistant, draft), /already waiting/);
});

test("nothing is paid without a mandate", async () => {
  const assistant = context();
  assistant.deployment = undefined as never;
  await assert.rejects(pay(assistant, "anything", "http://127.0.0.1:4000/signal/uptime"));
});

test("an assistant may ask for a budget that renews daily, and is told the total", () => {
  const assistant = context();
  const result = proposeMandate(assistant, { ...draft, hours: 720, renewsDaily: true });
  const [proposal] = assistant.store.proposals("CACCOUNT");
  assert.deepEqual([proposal!.budget, proposal!.durationLedgers, proposal!.periodLedgers], [20_000_000n, 518_400, 17_280]);
  assert.equal((result as { upToInTotal?: string }).upToInTotal, "$60.00");
  // A day or less is nothing to renew.
  assert.throws(() => proposeMandate(assistant, { ...draft, hours: 24, renewsDaily: true }), AssistantError);
  assert.throws(() => proposeMandate(assistant, { ...draft, hours: 720 }), AssistantError);
});
