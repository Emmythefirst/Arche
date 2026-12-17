//! A payment a mandate refuses, approved by the owner as a one-off rule.

use soroban_sdk::{vec, IntoVal};

use crate::world::{signed_by, Terms, World, START_LEDGER};

const AMOUNT: i128 = 800;
const EXPIRES: u32 = START_LEDGER + 100;

const UNVALIDATED_CONTEXT: u32 = 3002;
const NOT_ALLOWED: u32 = 4204;
const WRONG_PAYMENT: u32 = 4205;
const ALREADY_USED: u32 = 4206;

#[test]
fn the_approved_payment_goes_through_exactly_once() {
    let w = World::new();
    let rule = w.add_approval(&w.merchant, AMOUNT, Some(EXPIRES));
    let agent = signed_by(&w.agent);

    assert!(w.pay(rule, &agent, &w.merchant, AMOUNT));
    assert!(w.approval_used(rule));

    w.assert_refused(rule, &agent, &w.merchant, AMOUNT, &[ALREADY_USED]);
    assert_eq!(w.balance(&w.merchant), AMOUNT);
}

#[test]
fn two_copies_signed_together_pay_once() {
    let w = World::new();
    let rule = w.add_approval(&w.merchant, AMOUNT, Some(EXPIRES));
    let args = w.transfer_args(&w.merchant, AMOUNT);
    let first = w.entry(rule, &signed_by(&w.agent), &w.token, "transfer", &args);
    let second = w.entry(rule, &signed_by(&w.agent), &w.token, "transfer", &args);

    assert!(w.submit(&first, &w.token, "transfer", args.clone()));
    assert!(!w.submit(&second, &w.token, "transfer", args));
    assert_eq!(w.balance(&w.merchant), AMOUNT);
}

#[test]
fn it_cannot_be_split_resized_or_redirected() {
    let w = World::new();
    let rule = w.add_approval(&w.merchant, AMOUNT, Some(EXPIRES));
    let agent = signed_by(&w.agent);

    for amount in [1, AMOUNT / 2, AMOUNT - 1, AMOUNT + 1] {
        w.assert_refused(rule, &agent, &w.merchant, amount, &[WRONG_PAYMENT]);
    }
    w.assert_refused(rule, &agent, &w.stranger, AMOUNT, &[WRONG_PAYMENT]);

    // Refusals do not use it up.
    assert!(!w.approval_used(rule));
    assert!(w.pay(rule, &agent, &w.merchant, AMOUNT));
}

#[test]
fn it_needs_the_agents_signature_and_allows_no_other_call() {
    let w = World::new();
    let rule = w.add_approval(&w.merchant, AMOUNT, Some(EXPIRES));

    w.assert_refused(rule, &[], &w.merchant, AMOUNT, &[NOT_ALLOWED]);

    let approve = vec![
        &w.e,
        w.account.into_val(&w.e),
        w.merchant.into_val(&w.e),
        AMOUNT.into_val(&w.e),
        EXPIRES.into_val(&w.e),
    ];
    let outcome = w.check(rule, &signed_by(&w.agent), &w.token, "approve", approve);
    assert_eq!(outcome, Err(Some(NOT_ALLOWED)));
}

#[test]
fn it_lapses_if_unused() {
    let w = World::new();
    let rule = w.add_approval(&w.merchant, AMOUNT, Some(EXPIRES));
    w.advance_to(EXPIRES + 1);

    w.assert_refused(
        rule,
        &signed_by(&w.agent),
        &w.merchant,
        AMOUNT,
        &[UNVALIDATED_CONTEXT],
    );
}

#[test]
#[should_panic(expected = "Error(Contract, #4203)")]
fn an_approval_must_expire() {
    let w = World::new();
    w.add_approval(&w.merchant, AMOUNT, None);
}

#[test]
fn a_mandate_is_unchanged_by_an_approval_beside_it() {
    let w = World::new();
    let mandate = w.add_mandate(&Terms {
        agent: &w.agent,
        budget: 1_000,
        max_payment: 600,
        recipients: std::vec![&w.merchant].leak(),
        duration: 1_000,
    });
    let agent = signed_by(&w.agent);
    w.assert_refused(mandate, &agent, &w.merchant, AMOUNT, &[4005]);

    let approval = w.add_approval(&w.merchant, AMOUNT, Some(EXPIRES));
    assert!(w.pay(approval, &agent, &w.merchant, AMOUNT));

    assert_eq!(w.spent(mandate), 0);
    w.assert_refused(mandate, &agent, &w.merchant, AMOUNT, &[4005]);
}
