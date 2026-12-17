//! Caps the size of a single payment made under a context rule.
//!
//! Written for Arche. OpenZeppelin stellar-contracts 0.8.0 has no per-payment
//! cap. Unaudited. Emits no events, so that a payment's only events are the
//! token transfer and the spending limit's notice.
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

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO - DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct TxMaxAccountParams {
    /// The largest amount one payment may move, in the token's smallest unit.
    pub max_amount: i128,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum TxMaxError {
    NotInstalled = 4001,
    AlreadyInstalled = 4002,
    InvalidMax = 4003,
    /// Not a transfer from the account signed by the rule's signers.
    NotAllowed = 4004,
    AmountAboveMax = 4005,
}

#[contracttype]
pub enum TxMaxKey {
    /// Cap of one context rule of one account.
    Max(Address, u32),
}

fn read(e: &Env, key: &TxMaxKey) -> i128 {
    let max = e
        .storage()
        .persistent()
        .get(key)
        .unwrap_or_else(|| panic_with_error!(e, TxMaxError::NotInstalled));
    e.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND_TO);
    max
}

#[contract]
pub struct TxMaxPolicyContract;

#[contractimpl]
impl Policy for TxMaxPolicyContract {
    type AccountParams = TxMaxAccountParams;

    fn enforce(
        e: &Env,
        context: Context,
        authenticated_signers: Vec<Signer>,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();
        let max = read(e, &TxMaxKey::Max(smart_account.clone(), context_rule.id));
        let transfer = signed_transfer(
            e,
            &context,
            &authenticated_signers,
            &context_rule,
            &smart_account,
        )
        .unwrap_or_else(|| panic_with_error!(e, TxMaxError::NotAllowed));
        if transfer.amount > max {
            panic_with_error!(e, TxMaxError::AmountAboveMax);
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
            panic_with_error!(e, TxMaxError::NotAllowed);
        }
        if params.max_amount <= 0 {
            panic_with_error!(e, TxMaxError::InvalidMax);
        }
        let key = TxMaxKey::Max(smart_account, context_rule.id);
        if e.storage().persistent().has(&key) {
            panic_with_error!(e, TxMaxError::AlreadyInstalled);
        }
        e.storage().persistent().set(&key, &params.max_amount);
    }

    fn uninstall(e: &Env, context_rule: ContextRule, smart_account: Address) {
        smart_account.require_auth();
        let key = TxMaxKey::Max(smart_account, context_rule.id);
        e.storage().persistent().remove(&key);
    }
}

#[contractimpl]
impl TxMaxPolicyContract {
    pub fn get_max_amount(e: Env, context_rule_id: u32, smart_account: Address) -> i128 {
        read(&e, &TxMaxKey::Max(smart_account, context_rule_id))
    }
}
