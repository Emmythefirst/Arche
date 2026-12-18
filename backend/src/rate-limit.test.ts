import assert from "node:assert/strict";
import { test } from "node:test";
import { RateLimit } from "./rate-limit.ts";

const HOUR = 3_600_000;

test("lets each key do it only so often, then again once the window has passed", () => {
  const limit = new RateLimit(2, 100, HOUR);
  assert.equal(limit.allow("a", 0), true);
  assert.equal(limit.allow("a", 1_000), true);
  assert.equal(limit.allow("a", 2_000), false);
  assert.equal(limit.allow("b", 2_000), true, "another key is not held back");
  assert.equal(limit.allow("a", HOUR + 1), true, "the first one has aged out");
  assert.equal(limit.allow("a", HOUR + 2), false, "the second is still counted");
});

test("caps everyone together, so many keys cannot add up to a flood", () => {
  const limit = new RateLimit(5, 3, HOUR);
  assert.deepEqual(["a", "b", "c", "d", "e"].map((key) => limit.allow(key, 0)), [true, true, true, false, false]);
  assert.equal(limit.allow("f", HOUR + 1), true);
});

test("a refused attempt does not count against the key", () => {
  const limit = new RateLimit(1, 1, HOUR);
  assert.equal(limit.allow("a", 0), true);
  for (let i = 0; i < 20; i++) assert.equal(limit.allow("a", 1), false);
  assert.equal(limit.allow("a", HOUR + 1), true);
});

test("a slot can be given back when the thing it was for did not happen", () => {
  const limit = new RateLimit(1, 10, HOUR);
  assert.equal(limit.allow("a", 0), true);
  assert.equal(limit.allow("a", 1), false);
  limit.refund("a");
  assert.equal(limit.allow("a", 2), true, "it can try again");
  assert.equal(limit.allow("a", 3), false);
});
