import assert from "node:assert/strict";
import { test } from "node:test";
import { Store } from "./store.ts";

const record = (id: string, credentialId: string) => ({ id, credentialId, publicKey: "04ab", ledger: 100, createdAt: "2026-12-18T00:00:00Z" });

test("remembers an account by its id and by its passkey, one account per passkey", () => {
  const store = new Store(":memory:");
  store.addAccount(record("CAAA", "cred-a"));
  store.addAccount(record("CBBB", "cred-b"));

  assert.equal(store.account("CAAA")?.credentialId, "cred-a");
  assert.equal(store.accountByCredential("cred-b")?.id, "CBBB");
  assert.equal(store.accountByCredential("nobody"), undefined);
  assert.equal(store.account("CZZZ"), undefined);
  assert.equal(store.accountCount(), 2);
  // The same passkey cannot own two accounts, and an account cannot be added twice.
  assert.throws(() => store.addAccount(record("CCCC", "cred-a")));
  assert.throws(() => store.addAccount(record("CAAA", "cred-z")));
});

test("an account's passkeys are remembered, each with its own owner rule, and one can be removed", () => {
  const store = new Store(":memory:");
  store.addAccount(record("CAAA", "first"));
  // The first passkey is the account's rule 0, whether or not anyone wrote it down.
  assert.deepEqual(store.signersOf("CAAA").map((s) => [s.credentialId, s.ruleId]), [["first", 0]]);

  store.addSigner({ credentialId: "second", account: "CAAA", publicKey: "04cd", ruleId: 2, label: "Phone", createdAt: "2026-12-19T00:00:00Z" });
  assert.deepEqual(store.signersOf("CAAA").map((s) => [s.credentialId, s.ruleId, s.label]), [["first", 0, "First passkey"], ["second", 2, "Phone"]]);
  assert.equal(store.signerByCredential("second")?.account, "CAAA");
  assert.deepEqual(store.signersOf("CBBB"), []);
  assert.throws(() => store.addSigner({ credentialId: "second", account: "CBBB", publicKey: "x", ruleId: 0, label: "Again", createdAt: "now" }), "one passkey, one account");

  store.removeSigner("first");
  assert.deepEqual(store.signersOf("CAAA").map((s) => s.credentialId), ["second"]);
  assert.equal(store.signerByCredential("first"), undefined);
});
