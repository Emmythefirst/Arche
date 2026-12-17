//! Lets a context rule make one payment: a fixed recipient, an exact amount,
//! once. This is how the owner approves a payment a mandate refused.
//!
//! A budget cannot express this: it can be split into several smaller payments.
//! Here anything but the approved payment is refused, and the approval is marked
//! used in the same transaction that pays, so a second copy finds it used.
//!
//! Written for Arche. Unaudited. Emits no events.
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

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct OneTimeAccountParams {
    pub recipient: Address,
    /// The exact amount, in the token's smallest unit.
    pub amount: i128,
}

#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct Approval {
    pub recipient: Address,
    pub amount: i128,
    pub used: bool,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum OneTimeError {
    NotInstalled = 4201,
    AlreadyInstalled = 4202,
    /// The amount is not positive, or the rule never expires.
    InvalidTerms = 4203,
    /// Not a transfer from the account signed by the rule's signers.
    NotAllowed = 4204,
    /// Not the approved recipient and amount.
    WrongPayment = 4205,
    AlreadyUsed = 4206,
}

#[contracttype]
pub enum OneTimeKey {
    /// The approval held by one context rule of one account.
    Approval(Address, u32),
}

fn read(e: &Env, key: &OneTimeKey) -> Approval {
    e.storage()
        .persistent()
        .get(key)
        .unwrap_or_else(|| panic_with_error!(e, OneTimeError::NotInstalled))
}

#[contract]
pub struct OneTimePaymentPolicyContract;

#[contractimpl]
impl Policy for OneTimePaymentPolicyContract {
    type AccountParams = OneTimeAccountParams;

    fn enforce(
        e: &Env,
        context: Context,
        authenticated_signers: Vec<Signer>,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();
        let key = OneTimeKey::Approval(smart_account.clone(), context_rule.id);
        let mut approval = read(e, &key);
        let transfer = signed_transfer(
            e,
            &context,
            &authenticated_signers,
            &context_rule,
            &smart_account,
        )
        .unwrap_or_else(|| panic_with_error!(e, OneTimeError::NotAllowed));
        if approval.used {
            panic_with_error!(e, OneTimeError::AlreadyUsed);
        }
        if transfer.to != approval.recipient || transfer.amount != approval.amount {
            panic_with_error!(e, OneTimeError::WrongPayment);
        }
        // Undone with everything else if the payment or another policy fails.
        approval.used = true;
        e.storage().persistent().set(&key, &approval);
    }

    fn install(
        e: &Env,
        params: Self::AccountParams,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();
        if !matches!(context_rule.context_type, ContextRuleType::CallContract(_)) {
            panic_with_error!(e, OneTimeError::NotAllowed);
        }
        if params.amount <= 0 || context_rule.valid_until.is_none() {
            panic_with_error!(e, OneTimeError::InvalidTerms);
        }
        let key = OneTimeKey::Approval(smart_account, context_rule.id);
        if e.storage().persistent().has(&key) {
            panic_with_error!(e, OneTimeError::AlreadyInstalled);
        }
        let approval = Approval {
            recipient: params.recipient,
            amount: params.amount,
            used: false,
        };
        e.storage().persistent().set(&key, &approval);
    }

    fn uninstall(e: &Env, context_rule: ContextRule, smart_account: Address) {
        smart_account.require_auth();
        let key = OneTimeKey::Approval(smart_account, context_rule.id);
        e.storage().persistent().remove(&key);
    }
}

#[contractimpl]
impl OneTimePaymentPolicyContract {
    pub fn get_approval(e: Env, context_rule_id: u32, smart_account: Address) -> Approval {
        read(&e, &OneTimeKey::Approval(smart_account, context_rule_id))
    }
}
