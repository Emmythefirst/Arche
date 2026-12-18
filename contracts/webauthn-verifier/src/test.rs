extern crate std;

use p256::{
    ecdsa::{signature::hazmat::PrehashSigner, Signature, SigningKey},
    elliptic_curve::sec1::ToEncodedPoint,
    SecretKey,
};
use soroban_sdk::{xdr::ToXdr, Bytes, BytesN, Env};
use stellar_accounts::verifiers::{
    utils::base64_url_encode,
    webauthn::{WebAuthnSigData, AUTH_DATA_FLAGS_BE, AUTH_DATA_FLAGS_BS, AUTH_DATA_FLAGS_UP, AUTH_DATA_FLAGS_UV},
};

use crate::{WebAuthnVerifierContract, WebAuthnVerifierContractClient};

const PRESENT_AND_VERIFIED: u8 = AUTH_DATA_FLAGS_UP | AUTH_DATA_FLAGS_UV;

fn key(seed: u8) -> (SigningKey, [u8; 65]) {
    let secret = SecretKey::from_slice(&[seed; 32]).unwrap();
    let mut public = [0u8; 65];
    public.copy_from_slice(secret.public_key().to_encoded_point(false).as_bytes());
    (SigningKey::from(&secret), public)
}

/// What a device returns for an authorization digest: the client data names the
/// digest as the challenge, and the signature covers authenticatorData and the
/// hash of the client data.
struct Assertion {
    authenticator_data: std::vec::Vec<u8>,
    client_data: std::vec::Vec<u8>,
    signature: [u8; 64],
}

fn assertion(signing: &SigningKey, flags: u8, kind: &str, challenge_of: &[u8; 32]) -> Assertion {
    let mut challenge = [0u8; 43];
    base64_url_encode(&mut challenge, challenge_of);
    let client_data = std::format!(
        r#"{{"type":"{kind}","challenge":"{}","origin":"https://arche.example","crossOrigin":false}}"#,
        core::str::from_utf8(&challenge).unwrap()
    )
    .into_bytes();

    let mut authenticator_data = std::vec![7u8; 32];
    authenticator_data.push(flags);
    authenticator_data.extend_from_slice(&[0, 0, 0, 1]);

    let e = Env::default();
    let client_hash = e.crypto().sha256(&Bytes::from_slice(&e, &client_data)).to_array();
    let mut message = authenticator_data.clone();
    message.extend_from_slice(&client_hash);
    let signed = e.crypto().sha256(&Bytes::from_slice(&e, &message)).to_array();

    let signature: Signature = signing.sign_prehash(&signed).unwrap();
    // Soroban only accepts the low-S form of a signature.
    let signature = signature.normalize_s().unwrap_or(signature);
    let mut raw = [0u8; 64];
    raw.copy_from_slice(&signature.to_bytes());
    Assertion { authenticator_data, client_data, signature: raw }
}

/// What the account passes the verifier: the XDR of the assertion, as bytes.
fn sig_data(e: &Env, a: &Assertion) -> Bytes {
    encode(
        e,
        WebAuthnSigData {
            signature: BytesN::from_array(e, &a.signature),
            authenticator_data: Bytes::from_slice(e, &a.authenticator_data),
            client_data: Bytes::from_slice(e, &a.client_data),
        },
    )
}

fn encode(e: &Env, data: WebAuthnSigData) -> Bytes {
    data.to_xdr(e)
}

struct Fixture {
    e: Env,
    client: WebAuthnVerifierContractClient<'static>,
}

fn setup() -> Fixture {
    let e = Env::default();
    let id = e.register(WebAuthnVerifierContract, ());
    let client = WebAuthnVerifierContractClient::new(&e, &id);
    Fixture { e, client }
}

const DIGEST: [u8; 32] = [9u8; 32];
const OTHER_DIGEST: [u8; 32] = [10u8; 32];

fn payload(e: &Env, digest: &[u8; 32]) -> Bytes {
    Bytes::from_slice(e, digest)
}

#[test]
fn accepts_a_passkey_signature_over_the_digest() {
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let a = assertion(&signing, PRESENT_AND_VERIFIED, "webauthn.get", &DIGEST);
    assert!(client.verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &public), &sig_data(&e, &a)));
}

#[test]
fn accepts_a_synced_passkey() {
    // Passkeys kept in iCloud or Google Password Manager are flagged as backed up.
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let a = assertion(&signing, PRESENT_AND_VERIFIED | AUTH_DATA_FLAGS_BE | AUTH_DATA_FLAGS_BS, "webauthn.get", &DIGEST);
    assert!(client.verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &public), &sig_data(&e, &a)));
}

#[test]
fn refuses_a_signature_for_another_digest() {
    // The device signed a challenge naming a different action.
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let a = assertion(&signing, PRESENT_AND_VERIFIED, "webauthn.get", &OTHER_DIGEST);
    assert!(client.try_verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &public), &sig_data(&e, &a)).is_err());
}

#[test]
fn refuses_another_key() {
    let Fixture { e, client } = setup();
    let (signing, _) = key(3);
    let (_, someone_else) = key(4);
    let a = assertion(&signing, PRESENT_AND_VERIFIED, "webauthn.get", &DIGEST);
    assert!(client.try_verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &someone_else), &sig_data(&e, &a)).is_err());
}

#[test]
fn refuses_when_the_user_was_not_verified() {
    // A device that only noticed a touch, without a fingerprint, face or PIN.
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let a = assertion(&signing, AUTH_DATA_FLAGS_UP, "webauthn.get", &DIGEST);
    assert!(client.try_verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &public), &sig_data(&e, &a)).is_err());
}

#[test]
fn refuses_when_the_user_was_not_present() {
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let a = assertion(&signing, AUTH_DATA_FLAGS_UV, "webauthn.get", &DIGEST);
    assert!(client.try_verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &public), &sig_data(&e, &a)).is_err());
}

#[test]
fn refuses_a_registration_ceremony_used_as_a_signature() {
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let a = assertion(&signing, PRESENT_AND_VERIFIED, "webauthn.create", &DIGEST);
    assert!(client.try_verify(&payload(&e, &DIGEST), &BytesN::from_array(&e, &public), &sig_data(&e, &a)).is_err());
}

#[test]
fn refuses_tampered_data() {
    let Fixture { e, client } = setup();
    let (signing, public) = key(3);
    let key_data = BytesN::from_array(&e, &public);
    let good = assertion(&signing, PRESENT_AND_VERIFIED, "webauthn.get", &DIGEST);

    let parts = |auth: &[u8], json: &[u8], raw: &[u8; 64]| {
        encode(
            &e,
            WebAuthnSigData {
                signature: BytesN::from_array(&e, raw),
                authenticator_data: Bytes::from_slice(&e, auth),
                client_data: Bytes::from_slice(&e, json),
            },
        )
    };
    assert!(client.verify(&payload(&e, &DIGEST), &key_data, &parts(&good.authenticator_data, &good.client_data, &good.signature)));

    let mut auth = good.authenticator_data.clone();
    auth[33] ^= 1;
    assert!(client.try_verify(&payload(&e, &DIGEST), &key_data, &parts(&auth, &good.client_data, &good.signature)).is_err());

    let mut json = good.client_data.clone();
    json.push(b' ');
    assert!(client.try_verify(&payload(&e, &DIGEST), &key_data, &parts(&good.authenticator_data, &json, &good.signature)).is_err());

    let mut raw = good.signature;
    raw[10] ^= 1;
    assert!(client.try_verify(&payload(&e, &DIGEST), &key_data, &parts(&good.authenticator_data, &good.client_data, &raw)).is_err());
}

#[test]
fn refuses_data_that_is_not_an_assertion() {
    let Fixture { e, client } = setup();
    let (_, public) = key(3);
    let key_data = BytesN::from_array(&e, &public);
    // Bytes that are not an XDR assertion at all, and an assertion with nonsense inside.
    assert!(client.try_verify(&payload(&e, &DIGEST), &key_data, &Bytes::from_slice(&e, b"not xdr")).is_err());
    let nonsense = encode(
        &e,
        WebAuthnSigData {
            signature: BytesN::from_array(&e, &[0u8; 64]),
            authenticator_data: Bytes::from_slice(&e, &[1, 2, 3]),
            client_data: Bytes::from_slice(&e, b"not json"),
        },
    );
    assert!(client.try_verify(&payload(&e, &DIGEST), &key_data, &nonsense).is_err());
}

#[test]
fn a_key_is_its_own_canonical_form() {
    let Fixture { e, client } = setup();
    let (_, public) = key(3);
    let key_data = BytesN::from_array(&e, &public);
    assert_eq!(client.canonicalize_key(&key_data), Bytes::from_slice(&e, &public));
}
