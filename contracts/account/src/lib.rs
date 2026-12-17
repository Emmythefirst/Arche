//! The owner's smart account.
//!
//! Adapted from the OpenZeppelin `multisig-smart-account` example (MIT). The
//! stop switches are Arche's own.
//!
//! It starts with one rule: rule 0 (`Default`, "owner"), the owner signer with
//! no policy, which can do anything including managing rules and recovering
//! funds. Each mandate is a further rule the owner adds, letting an agent
//! signer call only one token, under policies, until it expires. No agent can
//! spend until the owner adds one.
//!
//! Two switches stop agents without touching their rules, each in one
//! transaction: `pause` stops all of them, `freeze` stops one signer. Both only
//! bind token rules. A `Default` rule is an owner's rule and is never stopped,
//! so the owner cannot be locked out.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    panic_with_error, Address, BytesN, Env, Map, String, Symbol, Val, Vec,
};
use stellar_accounts::smart_account::{
    self, AuthDigestPreimage, AuthPayload, ContextRule, ContextRuleType, ExecutionEntryPoint,
    Signer, SmartAccount, SmartAccountError,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum StopError {
    /// The owner has paused all agents.
    Paused = 5001,
    /// The owner has frozen a signer of this rule.
    Frozen = 5002,
}

#[contracttype]
pub enum StopKey {
    Paused,
    Frozen(Signer),
}

/// Refuses every token rule named for this authorization while its agent, or
/// every agent, is stopped. Signatures and policies are checked afterwards.
fn require_not_stopped(e: &Env, rule_ids: &Vec<u32>) {
    let paused = ArcheAccount::is_paused(e.clone());
    for rule_id in rule_ids.iter() {
        let rule = smart_account::get_context_rule(e, rule_id);
        if rule.context_type == ContextRuleType::Default {
            continue;
        }
        if paused {
            panic_with_error!(e, StopError::Paused);
        }
        // The rule's signers, not the ones who signed: leaving a frozen signer
        // out of the signatures must not get round the freeze.
        for signer in rule.signers.iter() {
            if ArcheAccount::is_frozen(e.clone(), signer) {
                panic_with_error!(e, StopError::Frozen);
            }
        }
    }
}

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

    /// Stops every agent. Needs the account's authorization, which only an
    /// owner rule can give for a call to the account itself.
    pub fn pause(e: Env) {
        e.current_contract_address().require_auth();
        e.storage().instance().set(&StopKey::Paused, &true);
    }

    pub fn unpause(e: Env) {
        e.current_contract_address().require_auth();
        e.storage().instance().remove(&StopKey::Paused);
    }

    pub fn is_paused(e: Env) -> bool {
        e.storage().instance().has(&StopKey::Paused)
    }

    /// Stops every rule this signer is on, including ones added later.
    pub fn freeze(e: Env, signer: Signer) {
        e.current_contract_address().require_auth();
        e.storage().instance().set(&StopKey::Frozen(signer), &true);
    }

    pub fn unfreeze(e: Env, signer: Signer) {
        e.current_contract_address().require_auth();
        e.storage().instance().remove(&StopKey::Frozen(signer));
    }

    pub fn is_frozen(e: Env, signer: Signer) -> bool {
        e.storage().instance().has(&StopKey::Frozen(signer))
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
        require_not_stopped(&e, &signatures.context_rule_ids);
        smart_account::do_check_auth(&e, &signature_payload, &signatures, &auth_contexts)
    }
}

#[contractimpl(contracttrait)]
impl SmartAccount for ArcheAccount {}

#[contractimpl(contracttrait)]
impl ExecutionEntryPoint for ArcheAccount {}
