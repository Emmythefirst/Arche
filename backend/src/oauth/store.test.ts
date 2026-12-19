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
const token = (grantId: string) => ({ hash: "h-" + grantId, kind: "access" as const, grantId, resource: "r", expiresAt: 1, used: false });

test("only connections whose app collected a token count, and the first of those holds the account's key", () => {
  const store = new OAuthStore(":memory:");
  assert.equal(store.firstGrantId("CAAAA"), undefined);
  // Allowed, but the app never came back: the oldest of all, and it counts for nothing.
  store.addGrant(grant("abandoned", "CAAAA", "2026-12-19T09:00:00Z"));
  store.addGrant(grant("second", "CAAAA", "2026-12-19T11:00:00Z"));
  store.addGrant(grant("first", "CAAAA", "2026-12-19T10:00:00Z", "2026-12-19T12:00:00Z"));
  store.addGrant(grant("other", "CBBBB", "2026-12-18T09:00:00Z"));
  for (const id of ["second", "first", "other"]) store.addToken(token(id));

  assert.deepEqual([...store.finished("CAAAA")].sort(), ["first", "second"]);
  assert.equal(store.firstGrantId("CAAAA"), "first", "a revoked connection still holds the account's key");
  assert.equal(store.firstGrantId("CBBBB"), "other");
});
