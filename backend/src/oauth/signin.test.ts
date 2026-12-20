import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE } from "@arche/core";
import { Store } from "../store.ts";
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
  assert.equal(sessions.valid(secret, 8 * 24 * 60 * 60 * 1000), false);

  const again = sessions.open(0);
  sessions.close(again);
  assert.equal(sessions.account(secret, 1_000), undefined, "a wallet session names no account");
  const person = sessions.open(0, "CPERSON");
  assert.equal(sessions.account(person, 1_000), "CPERSON");
  assert.equal(sessions.valid(person, 1_000), true);
  assert.equal(sessions.account(person, 8 * 24 * 60 * 60 * 1000), undefined, "not after it lapses");
  assert.equal(sessions.account("guess", 1_000), undefined);
  assert.equal(sessions.valid(again, 1_000), false);
  assert.equal(sessions.valid(secret, 1_000), true);
});

test("a passkey session remembers which passkey opened it", () => {
  const sessions = new Sessions();
  const secret = sessions.open(0, "CPERSON", "cred-1");
  assert.equal(sessions.credential(secret, 1_000), "cred-1");
  assert.equal(sessions.credential(secret, 8 * 24 * 60 * 60 * 1000), undefined, "not after it lapses");
  assert.equal(sessions.credential(sessions.open(0, "CPERSON"), 1_000), undefined);
  assert.equal(sessions.credential("guess", 1_000), undefined);
});

const DAY = 24 * 60 * 60 * 1000;

test("opening the app starts the seven days again, but not on every visit", () => {
  const sessions = new Sessions();
  const secret = sessions.open(0, "CPERSON", "cred-1");
  assert.equal(sessions.renew(secret, 10 * 60 * 1000), false, "nothing to move after ten minutes");
  assert.equal(sessions.renew(secret, 6 * DAY), true);
  assert.equal(sessions.account(secret, 12 * DAY), "CPERSON", "seven days from the visit, not from signing in");
  assert.equal(sessions.credential(secret, 12 * DAY), "cred-1");
  assert.equal(sessions.valid(secret, 14 * DAY), false);
  assert.equal(sessions.renew(secret, 14 * DAY), false, "a lapsed session is not brought back");
  assert.equal(sessions.renew("guess", 0), false);
});

test("sessions kept in the database outlive the server, and end with the passkey or the account", () => {
  const path = join(mkdtempSync(join(tmpdir(), "arche-")), "arche.db");
  const store = new Store(path);
  const before = new Sessions(store);
  const mine = before.open(0, "CPERSON", "cred-1");
  const backup = before.open(0, "CPERSON", "cred-2");
  const other = before.open(0, "COTHER", "cred-3");

  const reopened = new Store(path);
  const after = new Sessions(reopened);
  assert.equal(after.account(mine, 1_000), "CPERSON", "a restart signs nobody out");

  reopened.removeSigner("cred-2");
  assert.equal(after.valid(backup, 1_000), false, "a removed passkey is signed out");
  assert.equal(after.valid(mine, 1_000), true);
  reopened.deleteAccount("CPERSON");
  assert.equal(after.valid(mine, 1_000), false);
  assert.equal(after.valid(other, 1_000), true);
});
