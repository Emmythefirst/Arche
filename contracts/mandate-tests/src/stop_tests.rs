//! Pausing every agent, and freezing one.

use soroban_sdk::{vec, IntoVal, Val, Vec};

use crate::world::{signed_by, Terms, World};

const PAUSED: u32 = 5001;
const FROZEN: u32 = 5002;
const UNVALIDATED_CONTEXT: u32 = 3002;

fn terms<'a>(w: &'a World, agent: &'a ed25519_dalek::SigningKey) -> Terms<'a> {
    Terms {
        agent,
        budget: 1_000,
        max_payment: 600,
        recipients: std::vec![&w.merchant].leak(),
        duration: 1_000,
    }
}

/// The owner calling one of the account's switches.
fn owner(w: &World, function: &str, args: Vec<Val>) -> bool {
    w.call(0, &signed_by(&w.owner), &w.account, function, args)
}

#[test]
fn pause_stops_every_mandate_and_approval_and_unpause_restores_them() {
    let w = World::new();
    let first = w.add_mandate(&terms(&w, &w.agent));
    let second = w.add_mandate(&terms(&w, &w.other_agent));
    let approval = w.add_approval(&w.merchant, 800, Some(2_000));

    assert!(owner(&w, "pause", vec![&w.e]));
    assert!(w.client().is_paused());
    w.assert_refused(first, &signed_by(&w.agent), &w.merchant, 100, &[PAUSED]);
    w.assert_refused(
        second,
        &signed_by(&w.other_agent),
        &w.merchant,
        100,
        &[PAUSED],
    );
    w.assert_refused(approval, &signed_by(&w.agent), &w.merchant, 800, &[PAUSED]);

    assert!(owner(&w, "unpause", vec![&w.e]));
    assert_eq!(w.spent(first), 0, "a refused payment uses no budget");
    assert!(w.pay(first, &signed_by(&w.agent), &w.merchant, 100));
    assert!(w.pay(approval, &signed_by(&w.agent), &w.merchant, 800));
}

#[test]
fn the_owner_can_still_act_while_paused() {
    let w = World::new();
    assert!(owner(&w, "pause", vec![&w.e]));

    assert!(w.pay(0, &signed_by(&w.owner), &w.stranger, 100));
}

#[test]
fn freeze_stops_one_agents_mandates_and_no_others() {
    let w = World::new();
    let frozen = w.add_mandate(&terms(&w, &w.agent));
    let other = w.add_mandate(&terms(&w, &w.other_agent));
    let signer: Val = w.signer(&w.agent).into_val(&w.e);

    assert!(owner(&w, "freeze", vec![&w.e, signer]));
    w.assert_refused(frozen, &signed_by(&w.agent), &w.merchant, 100, &[FROZEN]);
    // Leaving the signature out does not get round it.
    w.assert_refused(frozen, &[], &w.merchant, 100, &[FROZEN]);
    assert!(w.pay(other, &signed_by(&w.other_agent), &w.merchant, 100));

    // A mandate added afterwards for the frozen agent is stopped too.
    let later = w.add_mandate(&terms(&w, &w.agent));
    w.assert_refused(later, &signed_by(&w.agent), &w.merchant, 100, &[FROZEN]);

    assert!(owner(&w, "unfreeze", vec![&w.e, signer]));
    assert!(w.pay(frozen, &signed_by(&w.agent), &w.merchant, 100));
}

#[test]
fn an_agent_cannot_work_the_switches() {
    let w = World::new();
    let rule = w.add_mandate(&terms(&w, &w.agent));
    let agent = signed_by(&w.agent);
    let signer: Val = w.signer(&w.agent).into_val(&w.e);
    assert!(owner(&w, "pause", vec![&w.e]));
    assert!(owner(&w, "freeze", vec![&w.e, signer]));

    for (function, args) in [("unpause", vec![&w.e]), ("unfreeze", vec![&w.e, signer])] {
        // Stopped before the context is even looked at, and refused on rule 0.
        assert!(!w.call(rule, &agent, &w.account, function, args.clone()));
        assert!(!w.call(0, &agent, &w.account, function, args.clone()));
        assert_eq!(
            w.check(0, &agent, &w.account, function, args),
            Err(Some(UNVALIDATED_CONTEXT))
        );
    }
    assert!(w.client().is_paused());
}

#[test]
fn the_switches_need_the_accounts_authorization() {
    let w = World::new();

    assert!(w.client().try_pause().is_err());
    assert!(w.client().try_freeze(&w.signer(&w.agent)).is_err());
    assert!(!w.client().is_paused());
}
