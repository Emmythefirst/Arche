import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign, verify } from "node:crypto";
import { test } from "node:test";
import { xdr } from "@stellar/stellar-sdk";
import { assertionXdr, derToRaw, passkeySigner, publicKeyFromSpki } from "./passkey.ts";

const ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
const big = (bytes: Uint8Array) => bytes.reduce((value, byte) => (value << 8n) | BigInt(byte), 0n);

function device() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  return { publicKey, privateKey, spki: new Uint8Array(publicKey.export({ type: "spki", format: "der" })) };
}

test("reads the 65-byte point out of a browser's public key", () => {
  const { spki, publicKey } = device();
  const point = publicKeyFromSpki(spki);
  assert.equal(point.length, 65);
  assert.equal(point[0], 4);
  // It is the same key: the point rebuilds the key the browser gave.
  const rebuilt = new Uint8Array([...spki.slice(0, 26), ...point]);
  assert.deepEqual(rebuilt, spki);
  assert.ok(publicKey);
});

test("refuses a key that is not a P-256 point", () => {
  const { spki } = device();
  assert.throws(() => publicKeyFromSpki(spki.slice(0, 80)), /not a P-256/);
  const wrongCurve = spki.slice();
  wrongCurve[20] = 0;
  assert.throws(() => publicKeyFromSpki(wrongCurve), /not a P-256/);
  assert.throws(() => passkeySigner("C" + "A".repeat(55), new Uint8Array(32)), /65 bytes/);
});

test("turns a DER signature into the raw form, always with the low s, and it still verifies", () => {
  const { publicKey, privateKey } = device();
  // Enough signatures that high-s ones certainly occur: half of all of them are.
  let flipped = 0;
  for (let i = 0; i < 60; i++) {
    const message = Buffer.from(`challenge ${i}`);
    const der = new Uint8Array(sign("sha256", message, { key: privateKey, dsaEncoding: "der" }));
    const raw = derToRaw(der);
    assert.equal(raw.length, 64);
    const s = big(raw.slice(32));
    assert.ok(s <= ORDER / 2n, "s must be in the lower half");
    if (s !== big(new Uint8Array(sign("sha256", message, { key: privateKey, dsaEncoding: "ieee-p1363" })).slice(32))) flipped++;
    // The flipped form is the same signature mathematically, so it verifies.
    assert.equal(verify("sha256", message, { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(raw)), true);
    // And it is not valid for another message.
    assert.equal(verify("sha256", Buffer.from("other"), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(raw)), false);
  }
  assert.ok(flipped > 0, "the test never met a high s, so it proves nothing");
});

test("refuses signatures that are not DER or are out of range", () => {
  assert.throws(() => derToRaw(new Uint8Array([1, 2, 3])), /not a DER/);
  assert.throws(() => derToRaw(new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x00, 0x02, 0x01, 0x01])), /out of range/);
  assert.throws(() => derToRaw(new Uint8Array([0x30, 0x10, 0x02, 0x20])), /cut short/);
});

test("encodes the assertion as the verifier's struct: three named fields in order", () => {
  const { privateKey } = device();
  const der = new Uint8Array(sign("sha256", Buffer.from("x"), { key: privateKey, dsaEncoding: "der" }));
  const bytes = assertionXdr({ authenticatorData: new Uint8Array(37).fill(7), clientDataJSON: Buffer.from('{"type":"webauthn.get"}'), signature: der });

  const decoded = xdr.ScVal.fromXDR(Buffer.from(bytes));
  assert.equal(decoded.type, "scvMap");
  const fields = decoded.type === "scvMap" ? (decoded.map ?? []) : [];
  const symbol = (key: xdr.ScVal) => (key.type === "scvSymbol" ? key.sym.toString() : "");
  const length = (value: xdr.ScVal) => (value.type === "scvBytes" ? value.bytes.value.length : -1);
  assert.deepEqual(fields.map((field) => symbol(field.key)), ["authenticator_data", "client_data", "signature"]);
  assert.equal(length(fields[0]!.val), 37);
  assert.equal(length(fields[2]!.val), 64);
  assert.equal(createHash("sha256").update(bytes).digest().length, 32);
});
