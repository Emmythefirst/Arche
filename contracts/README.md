# Contracts

Soroban contracts, built on [OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) 0.8.0 (MIT). The verifier and policy are thin wrappers around the audited library, adapted from its `multisig-smart-account` example; the account adds the constructor from OpenZeppelin's agent wallet walkthrough.

| Crate | What it does |
|---|---|
| `account` | The owner's smart account. Rule 0 is the owner; each further rule is an agent's permission to spend one token |
| `ed25519-verifier` | Checks an ed25519 signature for a rule signer. Stateless and shared |
| `spending-limit-policy` | Caps what a rule can transfer within a period of ledgers |

```sh
stellar contract build
cargo test
```
