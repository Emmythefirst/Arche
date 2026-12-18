/**
 * Passkeys (WebAuthn, P-256) as an account's owner.
 *
 * A device's passkey signs a challenge: here, the account's authorization
 * digest. What comes back is an assertion, which the passkey verifier contract
 * checks on-chain. This file turns what a browser hands over into what that
 * contract expects. It does no signing and holds no keys.
 */
import { xdr } from "@stellar/stellar-sdk";
import { externalSigner } from "./smart-account.ts";

/** What a browser returns from `navigator.credentials.get`. */
export interface PasskeyAssertion {
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  /** DER-encoded ECDSA signature, as the authenticator makes it. */
  signature: Uint8Array;
}

/** The order of the P-256 curve. Soroban accepts only signatures with `s` in the lower half. */
const ORDER = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;

function toBig(bytes: Uint8Array): bigint {
  return bytes.reduce((value, byte) => (value << 8n) | BigInt(byte), 0n);
}

function toBytes(value: bigint, length: number): Uint8Array {
  const out = new Uint8Array(length);
  for (let i = length - 1; i >= 0; i--, value >>= 8n) out[i] = Number(value & 0xffn);
  return out;
}

/** Reads one DER length at `at`; returns the length and where its contents start. */
function derLength(der: Uint8Array, at: number): [number, number] {
  const first = der[at];
  if (first === undefined) throw new Error("The signature is cut short");
  if (first < 0x80) return [first, at + 1];
  const size = first & 0x7f;
  if (size === 0 || size > 2) throw new Error("The signature has an unusual length");
  let length = 0;
  for (let i = 1; i <= size; i++) length = (length << 8) | (der[at + i] ?? 0);
  return [length, at + 1 + size];
}

/**
 * An authenticator's DER signature as the 64 bytes `r || s` the chain checks,
 * with `s` in the lower half of the curve. Both forms are valid ECDSA; only the
 * low one is accepted on-chain, so a high `s` is flipped to `ORDER - s`.
 */
export function derToRaw(der: Uint8Array): Uint8Array {
  if (der[0] !== 0x30) throw new Error("That is not a DER signature");
  const [, body] = derLength(der, 1);
  const integers: bigint[] = [];
  let at = body;
  for (let i = 0; i < 2; i++) {
    if (der[at] !== 0x02) throw new Error("That is not a DER signature");
    const [length, start] = derLength(der, at + 1);
    if (length < 1 || start + length > der.length) throw new Error("The signature is cut short");
    integers.push(toBig(der.subarray(start, start + length)));
    at = start + length;
  }
  const [r, s] = integers as [bigint, bigint];
  if (r <= 0n || r >= ORDER || s <= 0n || s >= ORDER) throw new Error("The signature is out of range");
  const low = s > ORDER / 2n ? ORDER - s : s;
  const raw = new Uint8Array(64);
  raw.set(toBytes(r, 32), 0);
  raw.set(toBytes(low, 32), 32);
  return raw;
}

/** The fixed start of a P-256 public key in SubjectPublicKeyInfo form (RFC 5480). */
const SPKI_PREFIX = Uint8Array.from([
  0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03,
  0x01, 0x07, 0x03, 0x42, 0x00,
]);

/**
 * The 65-byte uncompressed point (`04 || x || y`) in a browser's public key,
 * which it gives as SubjectPublicKeyInfo. Refuses any other kind of key.
 */
export function publicKeyFromSpki(spki: Uint8Array): Uint8Array {
  const fits = spki.length === SPKI_PREFIX.length + 65 && SPKI_PREFIX.every((byte, i) => spki[i] === byte);
  if (!fits || spki[SPKI_PREFIX.length] !== 0x04) throw new Error("That is not a P-256 passkey");
  return spki.slice(SPKI_PREFIX.length);
}

function entry(key: string, val: xdr.ScVal): xdr.ScMapEntry {
  return new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val });
}

/**
 * What the verifier receives as the signature: the XDR of a `WebAuthnSigData`
 * struct. A contract struct is a map with its field names as keys, in order.
 */
export function assertionXdr(assertion: PasskeyAssertion): Uint8Array {
  const raw = derToRaw(assertion.signature);
  const struct = xdr.ScVal.scvMap([
    entry("authenticator_data", xdr.ScVal.scvBytes(Buffer.from(assertion.authenticatorData))),
    entry("client_data", xdr.ScVal.scvBytes(Buffer.from(assertion.clientDataJSON))),
    entry("signature", xdr.ScVal.scvBytes(Buffer.from(raw))),
  ]);
  return struct.toXDR();
}

/** `Signer::External(passkey verifier, public key)`: how the account holds a passkey owner. */
export function passkeySigner(verifier: string, publicKey: Uint8Array): xdr.ScVal {
  if (publicKey.length !== 65 || publicKey[0] !== 0x04) throw new Error("A passkey's public key is 65 bytes");
  return externalSigner(verifier, publicKey);
}
