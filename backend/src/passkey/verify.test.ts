import assert from "node:assert/strict";
import { test } from "node:test";
import { Challenges } from "./challenges.ts";
import { softwareDevice } from "./test-device.ts";
import { PasskeyError, verifyAssertion, verifyRegistration } from "./verify.ts";
import type { Expected } from "./verify.ts";

const RP = "arche.example";
const expected = (challenge: string, over: Partial<Expected> = {}): Expected => ({ rpId: RP, origins: [`https://${RP}`], challenge, ...over });
const CHALLENGE = Buffer.alloc(32, 7).toString("base64url");

test("accepts a sign-in by the registered passkey", () => {
  const device = softwareDevice(RP);
  assert.doesNotThrow(() => verifyAssertion(device.assert(CHALLENGE), device.point, expected(CHALLENGE)));
});

test("refuses a sign-in that is not exactly what was asked for", () => {
  const device = softwareDevice(RP);
  const other = softwareDevice(RP);
  const ok = device.assert(CHALLENGE);
  const refuse = (input: ReturnType<typeof device.assert>, key = device.point, over: Partial<Expected> = {}, why: RegExp) =>
    assert.throws(() => verifyAssertion(input, key, expected(CHALLENGE, over)), (error) => error instanceof PasskeyError && why.test(error.message));

  refuse(ok, other.point, {}, /not this passkey/);
  refuse(device.assert(Buffer.alloc(32, 8).toString("base64url")), device.point, {}, /different request/);
  refuse(device.assert(CHALLENGE, { type: "webauthn.create" }), device.point, {}, /wrong kind/);
  refuse(device.assert(CHALLENGE, { at: "https://evil.example" }), device.point, {}, /another website/);
  refuse(ok, device.point, { rpId: "other.example" }, /another website/);
  refuse(device.assert(CHALLENGE, { flags: 0x01 }), device.point, {}, /fingerprint, face or PIN/);
  refuse(device.assert(CHALLENGE, { flags: 0x04 }), device.point, {}, /did not see a person/);
  refuse({ ...ok, signature: ok.signature.slice(0, 40) }, device.point, {}, /not this passkey/);
  refuse({ ...ok, clientDataJSON: Buffer.from("nope") }, device.point, {}, /could not be read/);
  refuse({ ...ok, authenticatorData: ok.authenticatorData.slice(0, 10) }, device.point, {}, /too short/);
});

test("accepts a registration and returns the public key", () => {
  const device = softwareDevice(RP);
  const key = verifyRegistration(device.register(CHALLENGE), expected(CHALLENGE));
  assert.deepEqual(key, device.point);
});

test("refuses a registration that is not exactly what was asked for", () => {
  const device = softwareDevice(RP);
  const refuse = (input: ReturnType<typeof device.register>, why: RegExp, over: Partial<Expected> = {}) =>
    assert.throws(() => verifyRegistration(input, expected(CHALLENGE, over)), (error) => error instanceof PasskeyError && why.test(error.message));

  refuse(device.register(CHALLENGE, { type: "webauthn.get" }), /wrong kind/);
  refuse(device.register(CHALLENGE, { at: "https://evil.example" }), /another website/);
  refuse(device.register(CHALLENGE, { flags: 0x05 }), /did not create/);
  refuse(device.register(CHALLENGE, { flags: 0x41 }), /fingerprint, face or PIN/);
  const real = device.register(CHALLENGE);
  refuse({ ...real, credentialId: Buffer.alloc(32, 2) }, /id does not match/);
  refuse({ ...real, spki: real.spki.slice(0, 50) }, /P-256/);
  refuse(real, /different request/, { challenge: Buffer.alloc(32, 9).toString("base64url") });
});

test("a challenge works once, for its own step, and only for five minutes", () => {
  const challenges = new Challenges();
  const login = challenges.issue("login", 0);
  assert.equal(challenges.consume(login, "register", 1_000), false, "wrong step");
  assert.equal(challenges.consume(login, "login", 1_000), false, "it was used up by the wrong-step attempt");

  const again = challenges.issue("login", 0);
  assert.equal(challenges.consume(again, "login", 1_000), true);
  assert.equal(challenges.consume(again, "login", 1_000), false, "never twice");

  const late = challenges.issue("login", 0);
  assert.equal(challenges.consume(late, "login", 301_000), false, "expired");
  assert.equal(challenges.consume("made-up", "login", 0), false);
});

test("a flood of challenges does not grow the list without end", () => {
  const challenges = new Challenges();
  const first = challenges.issue("login", 0);
  for (let i = 0; i < 2_500; i++) challenges.issue("login", 0);
  assert.equal(challenges.consume(first, "login", 1), false, "the oldest were dropped");
});
