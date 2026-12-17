//! A smart account on a test ledger, and a way to spend from it that goes
//! through the host's real authorization.

use std::cell::Cell;

use arche_account::{ArcheAccount, ArcheAccountClient};
use arche_ed25519_verifier::Ed25519VerifierContract;
use arche_one_time_payment_policy::{
    OneTimeAccountParams, OneTimePaymentPolicyContract, OneTimePaymentPolicyContractClient,
};
use arche_recipient_allowlist_policy::{AllowlistAccountParams, RecipientAllowlistPolicyContract};
use arche_spending_limit_policy::{SpendingLimitPolicyContract, SpendingLimitPolicyContractClient};
use arche_tx_max_policy::{TxMaxAccountParams, TxMaxPolicyContract};
use ed25519_dalek::{Signer as _, SigningKey};
use soroban_sdk::{
    auth::{Context, ContractContext},
    testutils::{Address as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec,
    xdr::{self, WriteXdr as _},
    Address, Bytes, BytesN, Env, IntoVal, Map, String, Symbol, TryFromVal, Val, Vec,
};
use stellar_accounts::{
    policies::spending_limit::SpendingLimitAccountParams,
    smart_account::{AuthDigestPreimage, AuthPayload, ContextRuleType, Signer},
};

pub const START_LEDGER: u32 = 1_000;
pub const FUNDS: i128 = 1_000_000;

/// The key a signer claims to be, and the key that actually signs.
pub type Signature<'a> = (&'a SigningKey, &'a SigningKey);

pub fn signed_by(key: &SigningKey) -> [Signature<'_>; 1] {
    [(key, key)]
}

pub struct Terms<'a> {
    pub agent: &'a SigningKey,
    pub budget: i128,
    pub max_payment: i128,
    pub recipients: &'a [&'a Address],
    /// Ledgers from now until the mandate expires.
    pub duration: u32,
}

#[derive(Clone, Copy)]
pub enum Policy {
    SpendingLimit,
    TxMax,
    Allowlist,
}

pub struct World {
    pub e: Env,
    pub account: Address,
    pub verifier: Address,
    pub spending_limit: Address,
    pub tx_max: Address,
    pub allowlist: Address,
    pub one_time: Address,
    pub token: Address,
    pub owner: SigningKey,
    pub agent: SigningKey,
    pub other_agent: SigningKey,
    pub merchant: Address,
    pub stranger: Address,
    nonce: Cell<i64>,
}

impl World {
    pub fn new() -> Self {
        let e = Env::default();
        e.ledger().set_sequence_number(START_LEDGER);

        let key = |byte: u8| SigningKey::from_bytes(&[byte; 32]);
        let (owner, agent, other_agent) = (key(1), key(2), key(3));

        let verifier = e.register(Ed25519VerifierContract, ());

        // A rule runs its policies in address order. Putting the spending limit
        // first means a later policy's refusal has a recorded spend to undo.
        let mut addresses = [
            Address::generate(&e),
            Address::generate(&e),
            Address::generate(&e),
        ];
        addresses.sort();
        let [spending_limit, tx_max, allowlist] = addresses;
        e.register_at(&spending_limit, SpendingLimitPolicyContract, ());
        e.register_at(&tx_max, TxMaxPolicyContract, ());
        e.register_at(&allowlist, RecipientAllowlistPolicyContract, ());
        let one_time = e.register(OneTimePaymentPolicyContract, ());

        let owner_signer = external(&e, &verifier, &owner);
        let account = e.register(ArcheAccount, (&owner_signer,));

        let token = e
            .register_stellar_asset_contract_v2(Address::generate(&e))
            .address();
        e.mock_all_auths();
        StellarAssetClient::new(&e, &token).mint(&account, &FUNDS);
        e.set_auths(&[]);

        let merchant = Address::generate(&e);
        let stranger = Address::generate(&e);
        World {
            e,
            account,
            verifier,
            spending_limit,
            tx_max,
            allowlist,
            one_time,
            token,
            owner,
            agent,
            other_agent,
            merchant,
            stranger,
            nonce: Cell::new(0),
        }
    }

    pub fn client(&self) -> ArcheAccountClient<'_> {
        ArcheAccountClient::new(&self.e, &self.account)
    }

    pub fn signer(&self, key: &SigningKey) -> Signer {
        external(&self.e, &self.verifier, key)
    }

    /// Adds a token rule with the given policies, as the owner would.
    pub fn add_rule(&self, terms: &Terms, period: u32, policies: &[Policy]) -> u32 {
        let e = &self.e;
        let mut recipients = Vec::new(e);
        for recipient in terms.recipients {
            recipients.push_back((*recipient).clone());
        }

        let mut installed: Map<Address, Val> = Map::new(e);
        for policy in policies {
            match policy {
                Policy::SpendingLimit => installed.set(
                    self.spending_limit.clone(),
                    SpendingLimitAccountParams {
                        spending_limit: terms.budget,
                        period_ledgers: period,
                    }
                    .into_val(e),
                ),
                Policy::TxMax => installed.set(
                    self.tx_max.clone(),
                    TxMaxAccountParams {
                        max_amount: terms.max_payment,
                    }
                    .into_val(e),
                ),
                Policy::Allowlist => installed.set(
                    self.allowlist.clone(),
                    AllowlistAccountParams {
                        recipients: recipients.clone(),
                    }
                    .into_val(e),
                ),
            }
        }

        e.mock_all_auths();
        let rule = self.client().add_context_rule(
            &ContextRuleType::CallContract(self.token.clone()),
            &String::from_str(e, "task"),
            &Some(e.ledger().sequence() + terms.duration),
            &vec![e, self.signer(terms.agent)],
            &installed,
        );
        e.set_auths(&[]);
        rule.id
    }

    /// A mandate as Arche creates one: all three policies, and a spending
    /// period longer than the mandate, so the budget never refills.
    pub fn add_mandate(&self, terms: &Terms) -> u32 {
        self.add_rule(
            terms,
            terms.duration + 1,
            &[Policy::SpendingLimit, Policy::TxMax, Policy::Allowlist],
        )
    }

    /// A rule holding one approval, as the owner adds it.
    pub fn add_approval(&self, recipient: &Address, amount: i128, valid_until: Option<u32>) -> u32 {
        let e = &self.e;
        let params = OneTimeAccountParams {
            recipient: recipient.clone(),
            amount,
        };
        let mut policies: Map<Address, Val> = Map::new(e);
        policies.set(self.one_time.clone(), params.into_val(e));

        e.mock_all_auths();
        let rule = self.client().add_context_rule(
            &ContextRuleType::CallContract(self.token.clone()),
            &String::from_str(e, "approval"),
            &valid_until,
            &vec![e, self.signer(&self.agent)],
            &policies,
        );
        e.set_auths(&[]);
        rule.id
    }

    pub fn approval_used(&self, rule: u32) -> bool {
        OneTimePaymentPolicyContractClient::new(&self.e, &self.one_time)
            .get_approval(&rule, &self.account)
            .used
    }

    pub fn spent(&self, rule: u32) -> i128 {
        SpendingLimitPolicyContractClient::new(&self.e, &self.spending_limit)
            .get_spending_limit_data(&rule, &self.account)
            .cached_total_spent
    }

    pub fn balance(&self, of: &Address) -> i128 {
        TokenClient::new(&self.e, &self.token).balance(of)
    }

    pub fn advance_to(&self, ledger: u32) {
        self.e.ledger().set_sequence_number(ledger);
    }

    pub fn transfer_args(&self, to: &Address, amount: i128) -> Vec<Val> {
        let e = &self.e;
        vec![
            e,
            self.account.into_val(e),
            to.into_val(e),
            amount.into_val(e),
        ]
    }

    fn auth_payload(&self, rule: u32, payload: [u8; 32], signatures: &[Signature]) -> AuthPayload {
        let e = &self.e;
        let rule_ids = vec![e, rule];
        let digest = AuthDigestPreimage {
            account: self.account.clone(),
            signature_payload: BytesN::from_array(e, &payload),
            context_rule_ids: rule_ids.clone(),
        }
        .digest(e)
        .to_array();

        let mut signers = Map::new(e);
        for (identity, key) in signatures {
            signers.set(
                self.signer(identity),
                Bytes::from_array(e, &key.sign(&digest).to_bytes()),
            );
        }
        AuthPayload {
            signers,
            context_rule_ids: rule_ids,
        }
    }

    /// Runs the account's checks and policies on one call. The error is the
    /// contract error code, or `None` when the host refused for another reason.
    /// A call that passes is recorded as spent, so use this for refusals.
    pub fn check(
        &self,
        rule: u32,
        signatures: &[Signature],
        contract: &Address,
        function: &str,
        args: Vec<Val>,
    ) -> Result<(), Option<u32>> {
        let e = &self.e;
        let payload = [7; 32];
        let context = Context::Contract(ContractContext {
            contract: contract.clone(),
            fn_name: Symbol::new(e, function),
            args,
        });
        e.try_invoke_contract_check_auth::<soroban_sdk::Error>(
            &self.account,
            &BytesN::from_array(e, &payload),
            self.auth_payload(rule, payload, signatures).into_val(e),
            &vec![e, context],
        )
        .map_err(|error| {
            error
                .ok()
                .filter(|error| error.is_type(xdr::ScErrorType::Contract))
                .map(|error| error.get_code())
        })
    }

    /// The signed authorization entry a client would attach to a transaction.
    pub fn entry(
        &self,
        rule: u32,
        signatures: &[Signature],
        contract: &Address,
        function: &str,
        args: &Vec<Val>,
    ) -> xdr::SorobanAuthorizationEntry {
        let e = &self.e;
        let scval = |val: &Val| xdr::ScVal::try_from_val(e, val).unwrap();
        let args: std::vec::Vec<xdr::ScVal> = args.iter().map(|val| scval(&val)).collect();
        let invocation = xdr::SorobanAuthorizedInvocation {
            function: xdr::SorobanAuthorizedFunction::ContractFn(xdr::InvokeContractArgs {
                contract_address: contract.into(),
                function_name: function.try_into().unwrap(),
                args: args.try_into().unwrap(),
            }),
            sub_invocations: Default::default(),
        };

        let nonce = self.nonce.get() + 1;
        self.nonce.set(nonce);
        let expires = e.ledger().sequence() + 100;
        let preimage =
            xdr::HashIdPreimage::SorobanAuthorization(xdr::HashIdPreimageSorobanAuthorization {
                network_id: xdr::Hash(e.ledger().network_id().to_array()),
                nonce,
                signature_expiration_ledger: expires,
                invocation: invocation.clone(),
            });
        let bytes = preimage.to_xdr(xdr::Limits::none()).unwrap();
        let payload = e.crypto().sha256(&Bytes::from_slice(e, &bytes)).to_array();

        xdr::SorobanAuthorizationEntry {
            credentials: xdr::SorobanCredentials::Address(xdr::SorobanAddressCredentials {
                address: (&self.account).into(),
                nonce,
                signature_expiration_ledger: expires,
                signature: scval(&self.auth_payload(rule, payload, signatures).into_val(e)),
            }),
            root_invocation: invocation,
        }
    }

    /// Submits one call with the given authorization. True if it went through.
    pub fn submit(
        &self,
        entry: &xdr::SorobanAuthorizationEntry,
        contract: &Address,
        function: &str,
        args: Vec<Val>,
    ) -> bool {
        self.e.set_auths(std::slice::from_ref(entry));
        let outcome = self.e.try_invoke_contract::<Val, soroban_sdk::Error>(
            contract,
            &Symbol::new(&self.e, function),
            args,
        );
        self.e.set_auths(&[]);
        outcome.is_ok()
    }

    pub fn call(
        &self,
        rule: u32,
        signatures: &[Signature],
        contract: &Address,
        function: &str,
        args: Vec<Val>,
    ) -> bool {
        let entry = self.entry(rule, signatures, contract, function, &args);
        self.submit(&entry, contract, function, args)
    }

    pub fn pay(&self, rule: u32, signatures: &[Signature], to: &Address, amount: i128) -> bool {
        self.call(
            rule,
            signatures,
            &self.token,
            "transfer",
            self.transfer_args(to, amount),
        )
    }

    /// Asserts a payment is refused with one of `codes`, and moves nothing.
    pub fn assert_refused(
        &self,
        rule: u32,
        signatures: &[Signature],
        to: &Address,
        amount: i128,
        codes: &[u32],
    ) {
        let outcome = self.check(
            rule,
            signatures,
            &self.token,
            "transfer",
            self.transfer_args(to, amount),
        );
        assert!(
            matches!(outcome, Err(Some(code)) if codes.contains(&code)),
            "expected one of {codes:?}, got {outcome:?}"
        );
        let before = self.balance(&self.account);
        assert!(!self.pay(rule, signatures, to, amount));
        assert_eq!(self.balance(&self.account), before);
    }
}

fn external(e: &Env, verifier: &Address, key: &SigningKey) -> Signer {
    Signer::External(
        verifier.clone(),
        Bytes::from_array(e, key.verifying_key().as_bytes()),
    )
}
