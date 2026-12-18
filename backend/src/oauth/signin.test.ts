import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@arche/core";
import { Sessions, SignIn } from "./signin.ts";

const HOST = "localhost:3000";

function signedBy(xdr: string, key: Keypair): string {
  const transaction = TransactionBuilder.fromXdr(xdr, NETWORK_PASSPHRASE);
  transaction.sign(key);
  return transaction.toXdr();
}

test("the owner's signature is accepted once", () => {
  const signIn = new SignIn();
  const owner = Keypair.random();
  const signed = signedBy(signIn.challenge(owner.publicKey(), "request-1", HOST, 0), owner);
  assert.equal(signIn.verify(signed, owner.publicKey(), "request-1", 1_000), true);
  assert.equal(signIn.verify(signed, owner.publicKey(), "request-1", 1_000), false);
});

test("another key, another request, a late or missing signature are refused", () => {
  const signIn = new SignIn();
  const owner = Keypair.random();
  const ask = () => signIn.challenge(owner.publicKey(), "request-1", HOST, 0);

  assert.equal(signIn.verify(signedBy(ask(), Keypair.random()), owner.publicKey(), "request-1", 1_000), false);
  assert.equal(signIn.verify(signedBy(ask(), owner), owner.publicKey(), "request-2", 1_000), false);
  assert.equal(signIn.verify(signedBy(ask(), owner), owner.publicKey(), "request-1", 600_000), false);
  assert.equal(signIn.verify(ask(), owner.publicKey(), "request-1", 1_000), false);
  assert.equal(signIn.verify("nonsense", owner.publicKey(), "request-1", 1_000), false);
});

test("a transaction we did not build is refused, however it is signed", () => {
  const owner = Keypair.random();
  const elsewhere = new SignIn().challenge(owner.publicKey(), "request-1", HOST, 0);
  assert.equal(new SignIn().verify(signedBy(elsewhere, owner), owner.publicKey(), "request-1", 1_000), false);
});

test("a session is good until it lapses or is closed, and only for the secret it was given", () => {
  const sessions = new Sessions();
  const secret = sessions.open(0);
  assert.equal(sessions.valid(secret, 1_000), true);
  assert.equal(sessions.valid("guess", 1_000), false);
  assert.equal(sessions.valid(undefined, 1_000), false);
  assert.equal(sessions.valid(secret, 9 * 60 * 60 * 1000), false);

  const again = sessions.open(0);
  sessions.close(again);
  assert.equal(sessions.account(secret, 1_000), undefined, "a wallet session names no account");
  const person = sessions.open(0, "CPERSON");
  assert.equal(sessions.account(person, 1_000), "CPERSON");
  assert.equal(sessions.valid(person, 1_000), true);
  assert.equal(sessions.account(person, 9 * 60 * 60 * 1000), undefined, "not after it lapses");
  assert.equal(sessions.account("guess", 1_000), undefined);
  assert.equal(sessions.valid(again, 1_000), false);
  assert.equal(sessions.valid(secret, 1_000), true);
});

test("a passkey session remembers which passkey opened it", () => {
  const sessions = new Sessions();
  const secret = sessions.open(0, "CPERSON", "cred-1");
  assert.equal(sessions.credential(secret, 1_000), "cred-1");
  assert.equal(sessions.credential(secret, 9 * 60 * 60 * 1000), undefined, "not after it lapses");
  assert.equal(sessions.credential(sessions.open(0, "CPERSON"), 1_000), undefined);
  assert.equal(sessions.credential("guess", 1_000), undefined);
});
