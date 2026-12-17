import assert from "node:assert/strict";
import { test } from "node:test";
import { Address, StrKey, xdr } from "@stellar/stellar-sdk";
import { addTokenRule } from "./calls.ts";
import { toStroops } from "./network.ts";

test("orders the policy map by address bytes, not by address text", () => {
  // A first byte of 0x34 puts a digit where 0x00 puts a letter, so text order is reversed.
  const low = StrKey.encodeContract(Buffer.from([0, ...Buffer.alloc(31)]));
  const high = StrKey.encodeContract(Buffer.from([0x34, ...Buffer.alloc(31)]));
  assert.ok(high.localeCompare(low) < 0, "the example must actually differ");

  const invocation = addTokenRule(low, {
    token: low,
    name: "task",
    validUntil: 100,
    verifier: low,
    signerPublicKey: Buffer.alloc(32),
    policies: [
      { address: high, params: xdr.ScVal.scvVoid() },
      { address: low, params: xdr.ScVal.scvVoid() },
    ],
  });
  const map = invocation.args[4]!;
  assert.equal(map.type, "scvMap");
  if (map.type !== "scvMap") return;
  assert.deepEqual(
    map.map!.map((e) => Address.fromScVal(e.key).toString()),
    [low, high],
  );
});

test("converts USDC amounts without floating point", () => {
  assert.equal(toStroops("1"), 10_000_000n);
  assert.equal(toStroops("0.0000001"), 1n);
  assert.equal(toStroops("12.5"), 125_000_000n);
  for (const bad of ["", "-1", "1.00000001", "1e3", " 1"]) assert.throws(() => toStroops(bad));
});
