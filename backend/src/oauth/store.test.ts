import assert from "node:assert/strict";
import { test } from "node:test";
import { OAuthStore } from "./store.ts";

const grant = (id: string, account: string, createdAt: string, revokedAt: string | null = null) => ({
  id,
  clientId: "c",
  clientName: "Claude",
  account,
  createdAt,
  lastUsedAt: null,
  revokedAt,
});

test("the first connection of an account is the oldest, revoked or not, and no other account's", () => {
  const store = new OAuthStore(":memory:");
  assert.equal(store.firstGrantId("CAAAA"), undefined);
  store.addGrant(grant("second", "CAAAA", "2026-12-19T11:00:00Z"));
  store.addGrant(grant("first", "CAAAA", "2026-12-19T10:00:00Z", "2026-12-19T12:00:00Z"));
  store.addGrant(grant("other", "CBBBB", "2026-12-18T09:00:00Z"));
  assert.equal(store.firstGrantId("CAAAA"), "first", "a revoked connection still holds the account's key");
  assert.equal(store.firstGrantId("CBBBB"), "other");
});
