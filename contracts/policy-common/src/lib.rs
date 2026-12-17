//! The check both Arche policies start from.
//!
//! The account does not require any signature on a rule that has policies: it
//! passes whatever signers did authenticate, possibly none, and leaves the
//! decision to the policies. A token rule also admits every function of the
//! token, `approve` included. So each policy must refuse anything that is not a
//! signed `transfer` out of the account.
#![no_std]

use soroban_sdk::{
    auth::{Context, ContractContext},
    symbol_short, Address, Env, TryFromVal, Val, Vec,
};
use stellar_accounts::smart_account::{ContextRule, ContextRuleType, Signer};

pub struct Transfer {
    pub to: Address,
    pub amount: i128,
}

/// Returns the payment being authorized if `context` is
/// `transfer(account, to, amount)` on the rule's token with a positive amount,
/// signed by every signer of the rule. Anything else is `None`.
///
/// A muxed destination is not an `Address`, so it is refused too.
pub fn signed_transfer(
    e: &Env,
    context: &Context,
    authenticated_signers: &Vec<Signer>,
    context_rule: &ContextRule,
    smart_account: &Address,
) -> Option<Transfer> {
    // `authenticated_signers` is the subset of the rule's signers who signed.
    if context_rule.signers.is_empty() || authenticated_signers.len() != context_rule.signers.len()
    {
        return None;
    }
    let ContextRuleType::CallContract(token) = &context_rule.context_type else {
        return None;
    };
    let Context::Contract(ContractContext {
        contract,
        fn_name,
        args,
    }) = context
    else {
        return None;
    };
    if contract != token || *fn_name != symbol_short!("transfer") || args.len() != 3 {
        return None;
    }

    let from: Address = argument(e, args, 0)?;
    let to: Address = argument(e, args, 1)?;
    let amount: i128 = argument(e, args, 2)?;
    (from == *smart_account && amount > 0).then_some(Transfer { to, amount })
}

fn argument<T: TryFromVal<Env, Val>>(e: &Env, args: &Vec<Val>, index: u32) -> Option<T> {
    T::try_from_val(e, &args.get(index)?).ok()
}
