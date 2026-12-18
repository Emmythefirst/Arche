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
