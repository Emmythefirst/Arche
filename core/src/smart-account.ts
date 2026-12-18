/**
 * Signing for an OpenZeppelin smart account (stellar-accounts 0.8.0).
 *
 * The account does not check a plain signature. It checks an `AuthPayload` that
 * names the context rule being used, signed over a digest that binds the
 * account and that rule to the host's signature payload.
 */
import { Address, authorizeEntry, hash, xdr } from "@stellar/stellar-sdk";
import type { Keypair } from "@stellar/stellar-sdk";

/** A key that signs for a smart account under one of its context rules. */
export interface RuleSigner {
  /** The smart account, `C...`. */
  account: string;
  /** The ed25519 verifier contract the rule's signer points at. */
  verifier: string;
  key: Keypair;
  ruleId: number;
}

function entry(key: string, val: xdr.ScVal): xdr.ScMapEntry {
  return new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val });
}

/** `Signer::External(verifier, public_key)` as the contract encodes it. */
export function externalSigner(verifier: string, publicKey: Uint8Array): xdr.ScVal {
  return xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol("External"),
    new Address(verifier).toScVal(),
    xdr.ScVal.scvBytes(publicKey),
  ]);
}

/** `Signer::Delegated(address)`: an account that approves with `require_auth`. */
export function delegatedSigner(address: string): xdr.ScVal {
  return xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Delegated"), new Address(address).toScVal()]);
}

function ruleIdList(ids: number[]): xdr.ScVal {
  return xdr.ScVal.scvVec(ids.map((id) => xdr.ScVal.scvU32(id)));
}

/** What every signer commits to: the account, the rules used and the host's payload. */
export function authDigestPreimage(account: string, ids: number[], signaturePayload: Uint8Array): xdr.ScVal {
  return xdr.ScVal.scvMap([
    entry("account", new Address(account).toScVal()),
    entry("context_rule_ids", ruleIdList(ids)),
    entry("signature_payload", xdr.ScVal.scvBytes(signaturePayload)),
  ]);
}

/** The digest every External signer signs, for any signer of `account` under the rules `ids`. */
export function authDigestFor(account: string, ids: number[], signaturePayload: Uint8Array): Uint8Array {
  return hash(authDigestPreimage(account, ids, signaturePayload).toXdr());
}

/** `sha256(XDR(AuthDigestPreimage { account, context_rule_ids, signature_payload }))` */
export function authDigest(signer: RuleSigner, signaturePayload: Uint8Array): Uint8Array {
  // One id per authorized call. Every invocation an agent signs has exactly one.
  return hash(authDigestPreimage(signer.account, [signer.ruleId], signaturePayload).toXdr());
}

/** An `AuthPayload` naming one signer and its signature bytes, for the rules in `ids`. */
export function payloadWith(ids: number[], signer: xdr.ScVal, signature: Uint8Array): xdr.ScVal {
  return xdr.ScVal.scvMap([
    entry("context_rule_ids", ruleIdList(ids)),
    entry("signers", xdr.ScVal.scvMap([new xdr.ScMapEntry({ key: signer, val: xdr.ScVal.scvBytes(signature) })])),
  ]);
}

/** The `AuthPayload` naming a delegated signer, which carries no signature of its own. */
export function delegatedPayload(address: string, ids: number[]): xdr.ScVal {
  return payloadWith(ids, delegatedSigner(address), new Uint8Array());
}

export function authPayload(signer: RuleSigner, signaturePayload: Uint8Array): xdr.ScVal {
  const signature = signer.key.sign(authDigest(signer, signaturePayload));
  return payloadWith([signer.ruleId], externalSigner(signer.verifier, signer.key.rawPublicKey()), signature);
}

/**
 * A replacement for the SDK's `authorizeEntry` that signs as the smart account.
 * The x402 client accepts it directly. The plain signing callback the SDK and
 * x402 pass in is ignored, because it cannot produce an `AuthPayload`.
 */
export function smartAccountAuthorizer(signer: RuleSigner): typeof authorizeEntry {
  return (authEntry, _signingCallback, validUntilLedger, networkPassphrase) =>
    authorizeEntry(
      authEntry,
      async (_preimage, signaturePayload) => ({ signatureScVal: authPayload(signer, signaturePayload!) }),
      validUntilLedger,
      networkPassphrase,
    );
}
