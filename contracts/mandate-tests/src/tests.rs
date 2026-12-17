use arche_recipient_allowlist_policy::AllowlistAccountParams;
use arche_tx_max_policy::{TxMaxAccountParams, TxMaxPolicyContractClient};
use soroban_sdk::{testutils::Address as _, vec, Address, IntoVal, Map, MuxedAddress, String, Val};
use stellar_accounts::smart_account::ContextRuleType;

use crate::world::{signed_by, Policy, Terms, World, FUNDS, START_LEDGER};

/// Error codes, by the contract that raises them.
mod error {
    pub const RULE_NOT_FOUND: u32 = 3000;
    pub const UNVALIDATED_CONTEXT: u32 = 3002;
    pub const UNAUTHORIZED_SIGNER: u32 = 3016;
    pub const OVER_BUDGET: u32 = 3221;
    pub const LIMIT_NOT_ALLOWED: u32 = 3223;
    pub const MAX_INVALID: u32 = 4003;
    pub const MAX_NOT_ALLOWED: u32 = 4004;
    pub const ABOVE_MAX: u32 = 4005;
    pub const LIST_INVALID: u32 = 4103;
    pub const LIST_NOT_ALLOWED: u32 = 4104;
    pub const NOT_LISTED: u32 = 4105;

    /// Whichever policy runs first refuses a call none of them accept.
    pub const ANY_NOT_ALLOWED: [u32; 3] = [LIMIT_NOT_ALLOWED, MAX_NOT_ALLOWED, LIST_NOT_ALLOWED];
}

const BUDGET: i128 = 1_000;
const MAX: i128 = 600;
const DAY: u32 = 17_280;

fn terms(world: &World) -> Terms<'_> {
    Terms {
        agent: &world.agent,
        budget: BUDGET,
        max_payment: MAX,
        // Leaked so that `Terms` can borrow a list; this is test code.
        recipients: std::vec![&world.merchant].leak(),
        duration: DAY,
    }
}

// The five cases of build step 3.

#[test]
fn a_payment_inside_the_mandate_goes_through() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    assert!(w.pay(rule, &signed_by(&w.agent), &w.merchant, 100));

    assert_eq!(w.balance(&w.merchant), 100);
    assert_eq!(w.balance(&w.account), FUNDS - 100);
    assert_eq!(w.spent(rule), 100);
}

#[test]
fn a_payment_above_the_per_payment_max_is_refused() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    w.assert_refused(
        rule,
        &signed_by(&w.agent),
        &w.merchant,
        MAX + 1,
        &[error::ABOVE_MAX],
    );
}

#[test]
fn a_payment_to_an_unlisted_recipient_is_refused() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    w.assert_refused(
        rule,
        &signed_by(&w.agent),
        &w.stranger,
        100,
        &[error::NOT_LISTED],
    );
}

#[test]
fn a_mandate_works_up_to_its_expiry_ledger_and_not_after() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    w.advance_to(START_LEDGER + DAY);
    assert!(w.pay(rule, &signed_by(&w.agent), &w.merchant, 100));

    w.advance_to(START_LEDGER + DAY + 1);
    w.assert_refused(
        rule,
        &signed_by(&w.agent),
        &w.merchant,
        100,
        &[error::UNVALIDATED_CONTEXT],
    );
}

#[test]
fn two_mandates_spend_independently() {
    let w = World::new();
    let first = w.add_mandate(&terms(&w));
    let second = w.add_mandate(&terms(&w));
    let agent = signed_by(&w.agent);

    assert!(w.pay(first, &agent, &w.merchant, MAX));
    assert!(w.pay(first, &agent, &w.merchant, BUDGET - MAX));
    w.assert_refused(first, &agent, &w.merchant, 1, &[error::OVER_BUDGET]);

    assert_eq!(w.spent(second), 0);
    assert!(w.pay(second, &agent, &w.merchant, MAX));
    assert_eq!(w.spent(first), BUDGET);
    assert_eq!(w.spent(second), MAX);
}

// Exact limits, the same ledger, and period rollover.

#[test]
fn the_exact_per_payment_max_is_allowed() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    assert!(w.pay(rule, &signed_by(&w.agent), &w.merchant, MAX));
}

#[test]
fn the_budget_can_be_spent_exactly_and_not_one_unit_more() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let agent = signed_by(&w.agent);

    assert!(w.pay(rule, &agent, &w.merchant, MAX));
    assert!(w.pay(rule, &agent, &w.merchant, BUDGET - MAX));

    assert_eq!(w.spent(rule), BUDGET);
    w.assert_refused(rule, &agent, &w.merchant, 1, &[error::OVER_BUDGET]);
}

#[test]
fn payments_in_one_ledger_cannot_exceed_the_budget_together() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let agent = signed_by(&w.agent);

    // Both are signed before either is applied, and each fits on its own.
    let args = w.transfer_args(&w.merchant, MAX);
    let first = w.entry(rule, &agent, &w.token, "transfer", &args);
    let second = w.entry(rule, &agent, &w.token, "transfer", &args);

    assert!(w.submit(&first, &w.token, "transfer", args.clone()));
    assert!(!w.submit(&second, &w.token, "transfer", args));
    assert_eq!(w.e.ledger().sequence(), START_LEDGER);
    assert_eq!(w.balance(&w.merchant), MAX);
}

#[test]
fn a_spending_limit_refills_one_full_period_after_the_spend() {
    const PERIOD: u32 = 100;
    let w = World::new();
    let all = [Policy::SpendingLimit, Policy::TxMax, Policy::Allowlist];
    let rule = w.add_rule(&terms(&w), PERIOD, &all);
    let agent = signed_by(&w.agent);

    assert!(w.pay(rule, &agent, &w.merchant, MAX));
    assert!(w.pay(rule, &agent, &w.merchant, BUDGET - MAX));

    w.advance_to(START_LEDGER + PERIOD - 1);
    w.assert_refused(rule, &agent, &w.merchant, 1, &[error::OVER_BUDGET]);

    w.advance_to(START_LEDGER + PERIOD);
    assert!(w.pay(rule, &agent, &w.merchant, MAX));
    assert_eq!(w.spent(rule), MAX);
}

#[test]
fn a_mandates_budget_never_refills_during_its_life() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let agent = signed_by(&w.agent);

    assert!(w.pay(rule, &agent, &w.merchant, MAX));
    assert!(w.pay(rule, &agent, &w.merchant, BUDGET - MAX));

    w.advance_to(START_LEDGER + DAY);
    w.assert_refused(rule, &agent, &w.merchant, 1, &[error::OVER_BUDGET]);
}

// All policies must pass.

#[test]
fn a_refusal_by_a_later_policy_undoes_the_earlier_ones_record() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    assert_eq!(
        w.client().get_context_rule(&rule).policies.get(0),
        Some(w.spending_limit.clone())
    );

    // Both fit the budget, so the spending limit passes and records them first.
    let agent = signed_by(&w.agent);
    w.assert_refused(rule, &agent, &w.merchant, MAX + 1, &[error::ABOVE_MAX]);
    w.assert_refused(rule, &agent, &w.stranger, 100, &[error::NOT_LISTED]);

    assert_eq!(w.spent(rule), 0);
}

#[test]
fn each_policy_of_ours_demands_the_rules_signature_by_itself() {
    let w = World::new();
    let max_only = w.add_rule(&terms(&w), DAY, &[Policy::TxMax]);
    let list_only = w.add_rule(&terms(&w), DAY, &[Policy::Allowlist]);

    // The account itself accepts no signatures at all on a rule with policies.
    w.assert_refused(max_only, &[], &w.merchant, 100, &[error::MAX_NOT_ALLOWED]);
    w.assert_refused(list_only, &[], &w.merchant, 100, &[error::LIST_NOT_ALLOWED]);

    assert!(w.pay(max_only, &signed_by(&w.agent), &w.merchant, 100));
    assert!(w.pay(list_only, &signed_by(&w.agent), &w.merchant, 100));
}

// What the agent's key cannot do.

#[test]
fn nothing_can_be_spent_without_a_signature() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    w.assert_refused(rule, &[], &w.merchant, 100, &error::ANY_NOT_ALLOWED);
}

#[test]
fn the_agent_cannot_sign_with_the_owner_rule() {
    let w = World::new();
    w.add_mandate(&terms(&w));

    w.assert_refused(
        0,
        &signed_by(&w.agent),
        &w.merchant,
        100,
        &[error::UNVALIDATED_CONTEXT],
    );

    // Claiming to be the owner does not help without the owner's key.
    let forged = [(&w.owner, &w.agent)];
    assert!(!w.pay(0, &forged, &w.merchant, 100));
    assert!(w.pay(0, &signed_by(&w.owner), &w.merchant, 100));
}

#[test]
fn the_agent_cannot_use_a_rule_it_is_not_a_signer_on() {
    let w = World::new();
    let theirs = w.add_mandate(&Terms {
        agent: &w.other_agent,
        ..terms(&w)
    });

    w.assert_refused(
        theirs,
        &signed_by(&w.agent),
        &w.merchant,
        100,
        &[error::UNAUTHORIZED_SIGNER],
    );
    let forged = [(&w.other_agent, &w.agent)];
    assert!(!w.pay(theirs, &forged, &w.merchant, 100));
}

#[test]
fn the_agent_cannot_call_other_contracts() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let agent = signed_by(&w.agent);
    let other_token =
        w.e.register_stellar_asset_contract_v2(Address::generate(&w.e))
            .address();

    // Another token, the account's own rules, and a policy's settings.
    let attempts = [
        (&other_token, "transfer", w.transfer_args(&w.merchant, 1)),
        (
            &w.account,
            "remove_context_rule",
            vec![&w.e, rule.into_val(&w.e)],
        ),
        (&w.account, "execute", vec![&w.e]),
        (&w.tx_max, "install", vec![&w.e]),
    ];
    for (contract, function, args) in attempts {
        assert_eq!(
            w.check(rule, &agent, contract, function, args),
            Err(Some(error::UNVALIDATED_CONTEXT)),
            "{function}"
        );
    }
    assert!(!w.call(
        rule,
        &agent,
        &w.account,
        "remove_context_rule",
        vec![&w.e, rule.into_val(&w.e)]
    ));
    assert_eq!(w.client().get_context_rules_count(), 2);
}

#[test]
fn the_agent_cannot_call_other_functions_of_the_token() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));

    // An allowance would let the spender pull funds past every limit.
    let approve = vec![
        &w.e,
        w.account.into_val(&w.e),
        w.stranger.into_val(&w.e),
        FUNDS.into_val(&w.e),
        (START_LEDGER + 100).into_val(&w.e),
    ];
    let outcome = w.check(
        rule,
        &signed_by(&w.agent),
        &w.token,
        "approve",
        approve.clone(),
    );
    assert!(matches!(outcome, Err(Some(code)) if error::ANY_NOT_ALLOWED.contains(&code)));
    assert!(!w.call(rule, &signed_by(&w.agent), &w.token, "approve", approve));
}

#[test]
fn an_authorization_cannot_be_replayed() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let args = w.transfer_args(&w.merchant, 100);
    let entry = w.entry(rule, &signed_by(&w.agent), &w.token, "transfer", &args);

    assert!(w.submit(&entry, &w.token, "transfer", args.clone()));
    assert!(!w.submit(&entry, &w.token, "transfer", args));

    assert_eq!(w.balance(&w.merchant), 100);
}

// Ending a mandate, and what only the owner may set.

#[test]
fn an_ended_mandate_cannot_be_used() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let agent = signed_by(&w.agent);
    assert!(w.pay(rule, &agent, &w.merchant, 100));

    assert!(w.call(
        0,
        &signed_by(&w.owner),
        &w.account,
        "remove_context_rule",
        vec![&w.e, rule.into_val(&w.e)]
    ));

    w.assert_refused(rule, &agent, &w.merchant, 100, &[error::RULE_NOT_FOUND]);
}

#[test]
fn a_policy_cannot_be_configured_without_the_accounts_authorization() {
    let w = World::new();
    let rule = w.client().get_context_rule(&w.add_mandate(&terms(&w)));
    let policy = TxMaxPolicyContractClient::new(&w.e, &w.tx_max);
    let params = TxMaxAccountParams { max_amount: FUNDS };

    assert!(policy.try_uninstall(&rule, &w.account).is_err());
    assert!(policy.try_install(&params, &rule, &w.account).is_err());
    assert_eq!(policy.get_max_amount(&rule.id, &w.account), MAX);
}

#[test]
fn a_mandate_with_meaningless_limits_cannot_be_created() {
    let w = World::new();
    w.e.mock_all_auths();
    let add = |policy: &Address, params: Val| {
        let mut policies = Map::new(&w.e);
        policies.set(policy.clone(), params);
        w.client()
            .try_add_context_rule(
                &ContextRuleType::CallContract(w.token.clone()),
                &String::from_str(&w.e, "task"),
                &None,
                &vec![&w.e, w.signer(&w.agent)],
                &policies,
            )
            .map_err(|error| error.map(|error| error.get_code()))
            .err()
    };

    let no_max = TxMaxAccountParams { max_amount: 0 }.into_val(&w.e);
    assert_eq!(add(&w.tx_max, no_max), Some(Ok(error::MAX_INVALID)));

    let nobody = AllowlistAccountParams {
        recipients: vec![&w.e],
    }
    .into_val(&w.e);
    assert_eq!(add(&w.allowlist, nobody), Some(Ok(error::LIST_INVALID)));
}

#[test]
fn a_muxed_destination_is_refused() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w));
    let muxed = MuxedAddress::from_str(
        &w.e,
        "MD6ROJBYLKQMOW3E7N4M2YBPUHMZD7PL65VRHRMO24BOVSBV5H3BQAAAAAAAAAAAAFII4",
    );
    let args = vec![
        &w.e,
        w.account.into_val(&w.e),
        muxed.into_val(&w.e),
        100_i128.into_val(&w.e),
    ];

    let outcome = w.check(rule, &signed_by(&w.agent), &w.token, "transfer", args);

    assert!(matches!(outcome, Err(Some(code)) if error::ANY_NOT_ALLOWED.contains(&code)));
}
