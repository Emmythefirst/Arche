//! The owner's smart account.
//!
//! Adapted from the OpenZeppelin `multisig-smart-account` example and the
//! constructor in its agent wallet walkthrough (MIT).
//!
//! Rule 0 (`Default`, "owner") is the owner signer with no policy: it can do
//! anything, including managing rules and recovering funds. Rule 1
//! (`CallContract(token)`, "agent") lets the agent signer call only the token,
//! until `valid_until`, within the spending limit.
#![no_std]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contractimpl,
    crypto::Hash,
    Address, BytesN, Env, IntoVal, Map, String, Symbol, Val, Vec,
};
use stellar_accounts::{
    policies::spending_limit::SpendingLimitAccountParams,
    smart_account::{
        self, AuthDigestPreimage, AuthPayload, ContextRule, ContextRuleType, ExecutionEntryPoint,
        Signer, SmartAccount, SmartAccountError,
    },
};

#[contract]
pub struct ArcheAccount;

#[contractimpl]
impl ArcheAccount {
    #[allow(clippy::too_many_arguments)]
    pub fn __constructor(
        e: &Env,
        owner: Signer,
        agent: Signer,
        token: Address,
        spending_limit_policy: Address,
        spending_limit: i128,
        period_ledgers: u32,
        valid_for_ledgers: u32,
    ) {
        smart_account::add_context_rule(
            e,
            &ContextRuleType::Default,
            &String::from_str(e, "owner"),
            None,
            &Vec::from_array(e, [owner]),
            &Map::new(e),
        );

        let params = SpendingLimitAccountParams {
            spending_limit,
            period_ledgers,
        };
        let mut policies = Map::new(e);
        policies.set(spending_limit_policy, params.into_val(e));
        smart_account::add_context_rule(
            e,
            &ContextRuleType::CallContract(token),
            &String::from_str(e, "agent"),
            Some(e.ledger().sequence() + valid_for_ledgers),
            &Vec::from_array(e, [agent]),
            &policies,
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

#[cfg(test)]
mod test;
