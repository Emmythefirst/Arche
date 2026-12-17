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

function ruleIds(signer: RuleSigner): xdr.ScVal {
  // One id per authorized call. Every invocation we sign has exactly one.
  return xdr.ScVal.scvVec([xdr.ScVal.scvU32(signer.ruleId)]);
}

/** `sha256(XDR(AuthDigestPreimage { account, context_rule_ids, signature_payload }))` */
export function authDigest(signer: RuleSigner, signaturePayload: Uint8Array): Uint8Array {
  const preimage = xdr.ScVal.scvMap([
    entry("account", new Address(signer.account).toScVal()),
    entry("context_rule_ids", ruleIds(signer)),
    entry("signature_payload", xdr.ScVal.scvBytes(signaturePayload)),
  ]);
  return hash(preimage.toXdr());
}

export function authPayload(signer: RuleSigner, signaturePayload: Uint8Array): xdr.ScVal {
  const signature = signer.key.sign(authDigest(signer, signaturePayload));
  return xdr.ScVal.scvMap([
    entry("context_rule_ids", ruleIds(signer)),
    entry(
      "signers",
      xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
          key: externalSigner(signer.verifier, signer.key.rawPublicKey()),
          val: xdr.ScVal.scvBytes(signature),
        }),
      ]),
    ),
  ]);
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
