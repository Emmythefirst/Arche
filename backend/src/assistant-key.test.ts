import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { assistantKeyFor } from "./assistant-key.ts";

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
