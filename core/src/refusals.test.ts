import assert from "node:assert/strict";
import { test } from "node:test";
import { describeRefusal } from "./refusals.ts";

test("a transfer to an address without USDC is explained", () => {
  assert.match(describeRefusal(13), /cannot receive USDC/);
});

test("an unknown code still gets a plain sentence", () => {
  assert.equal(describeRefusal(999999), "the contracts refused it");
  assert.equal(describeRefusal(undefined), "the contracts refused it");
});
