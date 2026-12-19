import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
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

  store.addSigner({ credentialId: "second", account: "CAAA", kind: "passkey", publicKey: "04cd", ruleId: 2, label: "Phone", createdAt: "2026-12-19T00:00:00Z" });
  assert.deepEqual(store.signersOf("CAAA").map((s) => [s.credentialId, s.ruleId, s.label]), [["first", 0, "First passkey"], ["second", 2, "Phone"]]);
  assert.equal(store.signerByCredential("second")?.account, "CAAA");
  assert.deepEqual(store.signersOf("CBBB"), []);
  assert.throws(() => store.addSigner({ credentialId: "second", account: "CBBB", kind: "passkey", publicKey: "x", ruleId: 0, label: "Again", createdAt: "now" }), "one passkey, one account");

  store.removeSigner("first");
  assert.deepEqual(store.signersOf("CAAA").map((s) => s.credentialId), ["second"]);
  assert.equal(store.signerByCredential("first"), undefined);
});

test("a Stellar wallet can be an owner too, found by its address, and old databases gain the column", () => {
  const store = new Store(":memory:");
  store.addAccount(record("CAAA", "first"));
  store.addSigner({ credentialId: "wallet:GWALLET", account: "CAAA", kind: "wallet", publicKey: "GWALLET", ruleId: 3, label: "My wallet", createdAt: "2026-12-19T00:00:00Z" });

  const found = store.signerByCredential("wallet:GWALLET");
  assert.deepEqual([found?.kind, found?.account, found?.ruleId, found?.publicKey], ["wallet", "CAAA", 3, "GWALLET"]);
  assert.equal(store.signersOf("CAAA").map((s) => s.kind).sort().join(), "passkey,wallet");
  assert.equal(store.signerByCredential("first")?.kind, "passkey");
});

test("a database made before wallets could own accounts is upgraded and keeps its passkeys", () => {
  const dir = mkdtempSync(join(tmpdir(), "arche-signers-"));
  const path = join(dir, "old.db");
  const old = new DatabaseSync(path);
  old.exec(`CREATE TABLE account_signers (credentialId TEXT PRIMARY KEY, account TEXT NOT NULL, publicKey TEXT NOT NULL,
    ruleId INTEGER NOT NULL, label TEXT NOT NULL, createdAt TEXT NOT NULL)`);
  old.prepare("INSERT INTO account_signers VALUES ('p', 'CAAA', '04ab', 0, 'First passkey', 'then')").run();
  old.close();

  const store = new Store(path);
  assert.equal(store.signerByCredential("p")?.kind, "passkey");
});

test("counts the test money given in a window, and gives back a reservation that failed", () => {
  const store = new Store(":memory:");
  const old = store.reserveGift("CAAA", 5_0000000n, "2026-12-17T00:00:00Z");
  const recent = store.reserveGift("CBBB", 5_0000000n, "2026-12-19T10:00:00Z");
  const failed = store.reserveGift("CCCC", 5_0000000n, "2026-12-19T11:00:00Z");
  assert.equal(store.giftedSince("2026-12-19T00:00:00Z"), 10_0000000n);
  store.releaseGift(failed);
  assert.equal(store.giftedSince("2026-12-19T00:00:00Z"), 5_0000000n);
  assert.equal(store.giftedSince("2026-12-16T00:00:00Z"), 10_0000000n);
  assert.ok(old < recent && recent < failed);
});

test("forgets one account's records and leaves everyone else's", () => {
  const store = new Store(":memory:");
  store.addAccount(record("CAAA", "cred-a"));
  store.addAccount(record("CBBB", "cred-b"));
  for (const account of ["CAAA", "CBBB"]) {
    store.addSigner({ credentialId: "s-" + account, account, publicKey: "04ab", ruleId: 0, label: "x", createdAt: "2026-12-18T00:00:00Z", kind: "passkey" });
    store.addWithdrawal({ txHash: "tx-" + account, account, recipient: "GXYZ", amount: 5n, at: "2026-12-18T00:00:00Z" });
    store.reserveGift(account, 5_0000000n, "2026-12-19T10:00:00Z");
  }
  assert.ok(store.deleteAccount("CAAA") >= 3);
  assert.equal(store.account("CAAA"), undefined);
  assert.equal(store.accountByCredential("cred-a"), undefined);
  assert.equal(store.withdrawals("CAAA").length, 0);
  // The other account is untouched, and the gift stays counted for the daily budget.
  assert.equal(store.account("CBBB")?.credentialId, "cred-b");
  assert.equal(store.withdrawals("CBBB").length, 1);
  assert.equal(store.giftedSince("2026-12-19T00:00:00Z"), 10_0000000n);
});
