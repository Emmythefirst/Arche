//! Stateless passkey (WebAuthn, secp256r1) signature verifier for smart account
//! signers. All the checking is OpenZeppelin's `stellar-accounts` WebAuthn
//! module: the challenge must be the account's authorization digest, the
//! assertion type must be `webauthn.get`, the device must have verified the user
//! (fingerprint, face or PIN), and the signature must be valid for the key.
//! Like the ed25519 verifier, it holds no state, so any number of accounts
//! can use one deployment.
#![no_std]

use soroban_sdk::{contract, contractimpl, panic_with_error, xdr::FromXdr, Bytes, BytesN, Env, Vec};
use stellar_accounts::verifiers::{
    webauthn::{self, WebAuthnError, WebAuthnSigData},
    Verifier,
};

#[contract]
pub struct WebAuthnVerifierContract;

#[contractimpl]
impl Verifier for WebAuthnVerifierContract {
    /// The passkey's public key: an uncompressed P-256 point, 65 bytes.
    type KeyData = BytesN<65>;
    /// The account hands the verifier its signature as plain bytes: the XDR of
    /// a `WebAuthnSigData` (the assertion's signature, authenticator data and
    /// client data JSON).
    type SigData = Bytes;

    fn verify(e: &Env, signature_payload: Bytes, key_data: BytesN<65>, sig_data: Bytes) -> bool {
        let assertion = WebAuthnSigData::from_xdr(e, &sig_data)
            .unwrap_or_else(|_| panic_with_error!(e, WebAuthnError::SignaturePayloadInvalid));
        webauthn::verify(e, &signature_payload, &key_data, &assertion)
    }

    fn canonicalize_key(e: &Env, key_data: BytesN<65>) -> Bytes {
        webauthn::canonicalize_key(e, &Bytes::from_slice(e, &key_data.to_array()))
    }

    fn batch_canonicalize_key(e: &Env, keys_data: Vec<BytesN<65>>) -> Vec<Bytes> {
        let mut keys = Vec::new(e);
        for key in keys_data.iter() {
            keys.push_back(Bytes::from_slice(e, &key.to_array()));
        }
        webauthn::batch_canonicalize_key(e, &keys)
    }
}

#[cfg(test)]
mod test;
