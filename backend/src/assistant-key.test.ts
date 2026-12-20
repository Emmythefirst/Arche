import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { assistantKeyFor, connectionKeyFor, demoKeyFor } from "./assistant-key.ts";

const OWN = "CAPPOWN";

test("the app's own account keeps the master key, every other account gets its own", () => {
  const master = Keypair.random();
  assert.equal(assistantKeyFor(master, OWN, OWN).publicKey(), master.publicKey());

  const a = assistantKeyFor(master, OWN, "CAAAA");
  const b = assistantKeyFor(master, OWN, "CBBBB");
  assert.notEqual(a.publicKey(), master.publicKey());
  assert.notEqual(a.publicKey(), b.publicKey());
});

test("the same account always gets the same key, and a different master gives different keys", () => {
  const master = Keypair.random();
  assert.equal(assistantKeyFor(master, OWN, "CAAAA").secret(), assistantKeyFor(master, OWN, "CAAAA").secret());
  assert.notEqual(assistantKeyFor(Keypair.random(), OWN, "CAAAA").publicKey(), assistantKeyFor(master, OWN, "CAAAA").publicKey());
});

test("a derived key is a usable signing key", () => {
  const key = assistantKeyFor(Keypair.random(), OWN, "CAAAA");
  const signature = key.sign(Buffer.from("digest"));
  assert.equal(Keypair.fromPublicKey(key.publicKey()).verify(Buffer.from("digest"), signature), true);
  assert.equal(key.rawPublicKey().length, 32);
});

test("the first connection keeps the account's key, and each later one gets a key of its own", () => {
  const master = Keypair.random();
  const first = connectionKeyFor(master, OWN, "CAAAA", "g1", "g1");
  const second = connectionKeyFor(master, OWN, "CAAAA", "g2", "g1");
  const third = connectionKeyFor(master, OWN, "CAAAA", "g3", "g1");
  assert.equal(first.publicKey(), assistantKeyFor(master, OWN, "CAAAA").publicKey(), "what was set up before still belongs to the first");
  assert.notEqual(second.publicKey(), first.publicKey());
  assert.notEqual(third.publicKey(), second.publicKey());
  // The same connection always gets the same key.
  assert.equal(connectionKeyFor(master, OWN, "CAAAA", "g2", "g1").secret(), second.secret());
});

test("another account's connections never share a key, even with the same connection id", () => {
  const master = Keypair.random();
  const a = connectionKeyFor(master, OWN, "CAAAA", "g2", "g1");
  const b = connectionKeyFor(master, OWN, "CBBBB", "g2", "g1");
  assert.notEqual(a.publicKey(), b.publicKey());
  // And a later connection's key is never the account's key, whatever it is called.
  assert.notEqual(a.publicKey(), assistantKeyFor(master, OWN, "CAAAA").publicKey());
});

test("each account's demo agent has a key of its own, which is not its assistant's", () => {
  const master = Keypair.random();
  assert.equal(demoKeyFor(master, OWN, OWN).publicKey(), master.publicKey(), "the app's own account keeps the agent key");

  const a = demoKeyFor(master, OWN, "CAAAA");
  const b = demoKeyFor(master, OWN, "CBBBB");
  assert.notEqual(a.publicKey(), master.publicKey());
  assert.notEqual(a.publicKey(), b.publicKey());
  assert.equal(demoKeyFor(master, OWN, "CAAAA").secret(), a.secret());
  // Even from the same master, a mandate made for the demo agent is no use to a connected assistant.
  assert.notEqual(a.publicKey(), assistantKeyFor(master, OWN, "CAAAA").publicKey());
});
