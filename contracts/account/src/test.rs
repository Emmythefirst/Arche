extern crate std;

use arche_ed25519_verifier::Ed25519VerifierContract;
use arche_spending_limit_policy::SpendingLimitPolicyContract;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    Address, Bytes, Env, String,
};
use stellar_accounts::smart_account::{ContextRuleType, Signer};

use crate::{ArcheAccount, ArcheAccountClient};

#[test]
fn constructor_creates_an_unrestricted_owner_rule_and_a_scoped_agent_rule() {
    let e = Env::default();
    e.ledger().set_sequence_number(1_000);

    let verifier = e.register(Ed25519VerifierContract, ());
    let policy = e.register(SpendingLimitPolicyContract, ());
    let token = Address::generate(&e);
    let owner = Signer::External(verifier.clone(), Bytes::from_array(&e, &[1; 32]));
    let agent = Signer::External(verifier, Bytes::from_array(&e, &[2; 32]));

    let account = e.register(
        ArcheAccount,
        (&owner, &agent, &token, &policy, 50_000_000_i128, 17_280_u32, 500_u32),
    );
    let client = ArcheAccountClient::new(&e, &account);

    let owner_rule = client.get_context_rule(&0);
    assert_eq!(owner_rule.context_type, ContextRuleType::Default);
    assert_eq!(owner_rule.name, String::from_str(&e, "owner"));
    assert_eq!(owner_rule.valid_until, None);
    assert_eq!(owner_rule.signers, soroban_sdk::vec![&e, owner]);
    assert!(owner_rule.policies.is_empty());

    let agent_rule = client.get_context_rule(&1);
    assert_eq!(agent_rule.context_type, ContextRuleType::CallContract(token));
    assert_eq!(agent_rule.valid_until, Some(1_500));
    assert_eq!(agent_rule.signers, soroban_sdk::vec![&e, agent]);
    assert_eq!(agent_rule.policies, soroban_sdk::vec![&e, policy]);
}
