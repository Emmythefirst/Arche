//! Restricts a context rule to payments to listed recipients.
//!
//! Written for Arche. OpenZeppelin stellar-contracts 0.8.0 (the audited
//! release) has no allowlist policy; its 0.9.0 release candidate has an
//! unaudited `recipient_guard`, whose checks this follows. Unaudited. Emits no
//! events, so that a payment's only events are the token transfer and the
//! spending limit's notice. The list is fixed: to change it, end the rule and
//! create another.
#![no_std]

use arche_policy_common::signed_transfer;
use soroban_sdk::{
    auth::Context, contract, contracterror, contractimpl, contracttype, panic_with_error, Address,
    Env, Vec,
};
use stellar_accounts::{
    policies::Policy,
    smart_account::{ContextRule, ContextRuleType, Signer},
};

/// Bounds what a payment pays to read the list.
pub const MAX_RECIPIENTS: u32 = 20;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO - DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct AllowlistAccountParams {
    /// Who the rule may pay: 1 to [`MAX_RECIPIENTS`] addresses.
    pub recipients: Vec<Address>,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum AllowlistError {
    NotInstalled = 4101,
    AlreadyInstalled = 4102,
    /// The list is empty or too long.
    InvalidList = 4103,
    /// Not a transfer from the account signed by the rule's signers.
    NotAllowed = 4104,
    RecipientNotAllowed = 4105,
}

#[contracttype]
pub enum AllowlistKey {
    /// Recipients of one context rule of one account.
    Recipients(Address, u32),
}

fn read(e: &Env, key: &AllowlistKey) -> Vec<Address> {
    let recipients = e
        .storage()
        .persistent()
        .get(key)
        .unwrap_or_else(|| panic_with_error!(e, AllowlistError::NotInstalled));
    e.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND_TO);
    recipients
}

#[contract]
pub struct RecipientAllowlistPolicyContract;

#[contractimpl]
impl Policy for RecipientAllowlistPolicyContract {
    type AccountParams = AllowlistAccountParams;

    fn enforce(
        e: &Env,
        context: Context,
        authenticated_signers: Vec<Signer>,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();
        let recipients = read(
            e,
            &AllowlistKey::Recipients(smart_account.clone(), context_rule.id),
        );
        let transfer = signed_transfer(
            e,
            &context,
            &authenticated_signers,
            &context_rule,
            &smart_account,
        )
        .unwrap_or_else(|| panic_with_error!(e, AllowlistError::NotAllowed));
        if !recipients.contains(&transfer.to) {
            panic_with_error!(e, AllowlistError::RecipientNotAllowed);
        }
    }

    fn install(
        e: &Env,
        params: Self::AccountParams,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();
        if !matches!(context_rule.context_type, ContextRuleType::CallContract(_)) {
            panic_with_error!(e, AllowlistError::NotAllowed);
        }
        if params.recipients.is_empty() || params.recipients.len() > MAX_RECIPIENTS {
            panic_with_error!(e, AllowlistError::InvalidList);
        }
        let key = AllowlistKey::Recipients(smart_account, context_rule.id);
        if e.storage().persistent().has(&key) {
            panic_with_error!(e, AllowlistError::AlreadyInstalled);
        }
        e.storage().persistent().set(&key, &params.recipients);
    }

    fn uninstall(e: &Env, context_rule: ContextRule, smart_account: Address) {
        smart_account.require_auth();
        let key = AllowlistKey::Recipients(smart_account, context_rule.id);
        e.storage().persistent().remove(&key);
    }
}

#[contractimpl]
impl RecipientAllowlistPolicyContract {
    pub fn get_recipients(e: Env, context_rule_id: u32, smart_account: Address) -> Vec<Address> {
        read(
            &e,
            &AllowlistKey::Recipients(smart_account, context_rule_id),
        )
    }
}
