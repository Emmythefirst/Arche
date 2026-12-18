import assert from "node:assert/strict";
import { test } from "node:test";
import { toStroops } from "@arche/core";
import { dailyBudget, withinBudget } from "./faucet.ts";

test("the daily budget is 100 USDC unless a positive amount is set", () => {
  assert.equal(dailyBudget(undefined), toStroops("100"));
  assert.equal(dailyBudget(""), toStroops("100"));
  assert.equal(dailyBudget("40"), toStroops("40"));
  assert.equal(dailyBudget(" 12.5 "), toStroops("12.5"));
  assert.equal(dailyBudget("0"), toStroops("100"));
  assert.equal(dailyBudget("-5"), toStroops("100"));
  assert.equal(dailyBudget("lots"), toStroops("100"));
});

test("a gift is allowed only while the day's total stays within the budget", () => {
  const budget = toStroops("10");
  assert.equal(withinBudget(0n, toStroops("5"), budget), true);
  assert.equal(withinBudget(toStroops("5"), toStroops("5"), budget), true);
  assert.equal(withinBudget(toStroops("6"), toStroops("5"), budget), false);
});
