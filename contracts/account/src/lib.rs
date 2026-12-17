//! The owner's smart account.
//!
//! Adapted from the OpenZeppelin `multisig-smart-account` example (MIT).
//!
//! It starts with one rule: rule 0 (`Default`, "owner"), the owner signer with
//! no policy, which can do anything including managing rules and recovering
//! funds. Each mandate is a further rule the owner adds, letting an agent
//! signer call only one token, under policies, until it expires. No agent can
//! spend until the owner adds one.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contractimpl,
    crypto::Hash,
    Address, BytesN, Env, Map, String, Symbol, Val, Vec,
};
use stellar_accounts::smart_account::{
    self, AuthDigestPreimage, AuthPayload, ContextRule, ContextRuleType, ExecutionEntryPoint,
    Signer, SmartAccount, SmartAccountError,
};

#[contract]
pub struct ArcheAccount;

#[contractimpl]
impl ArcheAccount {
    pub fn __constructor(e: &Env, owner: Signer) {
        smart_account::add_context_rule(
            e,
            &ContextRuleType::Default,
            &String::from_str(e, "owner"),
            None,
            &Vec::from_array(e, [owner]),
            &Map::new(e),
        );
    }
}

#[contractimpl]
impl CustomAccountInterface for ArcheAccount {
    type Error = SmartAccountError;
    type Signature = AuthPayload;

    fn __check_auth(
        e: Env,
        signature_payload: Hash<32>,
        signatures: AuthPayload,
        auth_contexts: Vec<Context>,
    ) -> Result<(), Self::Error> {
        smart_account::do_check_auth(&e, &signature_payload, &signatures, &auth_contexts)
    }
}

#[contractimpl(contracttrait)]
impl SmartAccount for ArcheAccount {}

#[contractimpl(contracttrait)]
impl ExecutionEntryPoint for ArcheAccount {}
