import assert from "node:assert/strict";
import { test } from "node:test";
import { cookieValue, isLocalHost } from "./owner-auth.ts";

test("only a Host header naming this machine counts as local", () => {
  for (const host of ["localhost:3000", "127.0.0.1:3000", "localhost", "[::1]:3000"]) assert.equal(isLocalHost(host), true, host);
  // A name that merely starts or ends like a local one, a tunnel, or nothing at all.
  for (const host of ["localhost.evil.example", "evil.example:3000", "x.localhost.example", "127.0.0.1.evil.example", "", null, "not a host"]) {
    assert.equal(isLocalHost(host), false, String(host));
  }
});

test("reads one cookie by name, whatever surrounds it", () => {
  assert.equal(cookieValue("a=1; arche_session=abc_-9; b=2", "arche_session"), "abc_-9");
  assert.equal(cookieValue("arche_session=x=y", "arche_session"), "x=y");
  assert.equal(cookieValue("not_arche_session=zzz", "arche_session"), undefined);
  assert.equal(cookieValue("arche_session=", "arche_session"), undefined);
  assert.equal(cookieValue(null, "arche_session"), undefined);
});
