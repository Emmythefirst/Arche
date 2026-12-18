/**
 * Checking what a browser sends when someone registers a passkey or signs in
 * with one. The chain checks the signatures that authorize money; this decides
 * who is allowed into an account's screens, so it is every bit as strict:
 * the right ceremony, the challenge this server issued, this website, a device
 * that verified the person, and a valid signature from the registered key.
 */
import { createHash, createPublicKey, verify } from "node:crypto";
import { publicKeyFromSpki } from "@arche/core";

export class PasskeyError extends Error {}

export interface Expected {
  /** The relying party id: the domain the passkey belongs to. */
  rpId: string;
  /** Websites a ceremony may have run on, such as `https://arche.example`. */
  origins: string[];
  /** The challenge this server issued, base64url. */
  challenge: string;
}

const FLAG_PRESENT = 0x01;
const FLAG_VERIFIED = 0x04;
const FLAG_ATTESTED = 0x40;
/** SubjectPublicKeyInfo header for a P-256 key; the point follows. */
const SPKI_PREFIX = Buffer.from("3059301306072a8648ce3d020106082a8648ce3d030107034200", "hex");

const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest();

function clientData(bytes: Uint8Array, type: "webauthn.get" | "webauthn.create", expected: Expected): void {
  let parsed: { type?: unknown; challenge?: unknown; origin?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(bytes).toString("utf8"));
  } catch {
    throw new PasskeyError("The browser's answer could not be read");
  }
  if (parsed.type !== type) throw new PasskeyError("That is the wrong kind of passkey step");
  if (parsed.challenge !== expected.challenge) throw new PasskeyError("That answer is for a different request");
  if (typeof parsed.origin !== "string" || !expected.origins.includes(parsed.origin)) {
    throw new PasskeyError("That passkey step ran on another website");
  }
}

function authenticatorData(data: Uint8Array, expected: Expected): number {
  if (data.length < 37) throw new PasskeyError("The device's answer is too short");
  if (!sha256(Buffer.from(expected.rpId)).equals(Buffer.from(data.subarray(0, 32)))) {
    throw new PasskeyError("That passkey belongs to another website");
  }
  const flags = data[32]!;
  if (!(flags & FLAG_PRESENT)) throw new PasskeyError("The device did not see a person");
  if (!(flags & FLAG_VERIFIED)) throw new PasskeyError("The device did not check the person's fingerprint, face or PIN");
  return flags;
}

export interface AssertionInput {
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  /** DER ECDSA signature. */
  signature: Uint8Array;
}

/** Throws unless `input` is a fresh sign-in by the holder of `publicKey` (65 bytes). */
export function verifyAssertion(input: AssertionInput, publicKey: Uint8Array, expected: Expected): void {
  clientData(input.clientDataJSON, "webauthn.get", expected);
  authenticatorData(input.authenticatorData, expected);
  const key = createPublicKey({ key: Buffer.concat([SPKI_PREFIX, publicKey]), format: "der", type: "spki" });
  const signed = Buffer.concat([input.authenticatorData, sha256(input.clientDataJSON)]);
  let good = false;
  try {
    good = verify("sha256", signed, { key, dsaEncoding: "der" }, input.signature);
  } catch {
    good = false;
  }
  if (!good) throw new PasskeyError("That is not this passkey's signature");
}

export interface RegistrationInput {
  credentialId: Uint8Array;
  /** The public key as the browser gives it: SubjectPublicKeyInfo. */
  spki: Uint8Array;
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
}

/** Throws unless `input` is a fresh registration; returns the 65-byte public key. */
export function verifyRegistration(input: RegistrationInput, expected: Expected): Uint8Array {
  clientData(input.clientDataJSON, "webauthn.create", expected);
  const flags = authenticatorData(input.authenticatorData, expected);
  if (!(flags & FLAG_ATTESTED)) throw new PasskeyError("The device did not create a new passkey");

  // After the 37 header bytes: authenticator id (16), credential id length (2), credential id.
  const data = input.authenticatorData;
  if (data.length < 55) throw new PasskeyError("The device's answer is too short");
  const idLength = (data[53]! << 8) | data[54]!;
  const id = data.subarray(55, 55 + idLength);
  if (id.length !== idLength || !Buffer.from(id).equals(Buffer.from(input.credentialId))) {
    throw new PasskeyError("The passkey's id does not match");
  }
  try {
    return publicKeyFromSpki(input.spki);
  } catch {
    throw new PasskeyError("Only passkeys made with the P-256 curve work here");
  }
}
