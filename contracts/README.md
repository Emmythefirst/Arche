# Contracts

Soroban contracts, built on [OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) 0.8.0 (MIT).

| Crate | What it does | Whose code |
|---|---|---|
| `account` | The owner's smart account. Starts with only the owner rule; can pause all agents or freeze one | OpenZeppelin's library; the stop switches are ours, unaudited |
| `ed25519-verifier` | Checks a rule signer's ed25519 signature | Thin contract over OpenZeppelin's library |
| `spending-limit-policy` | A mandate's budget | OpenZeppelin's logic, from their example |
| `tx-max-policy` | A mandate's per-payment maximum | Ours, unaudited |
| `recipient-allowlist-policy` | A mandate's allowed recipients | Ours, unaudited |
| `one-time-payment-policy` | An approval: one exact payment, once | Ours, unaudited |
| `policy-common` | The signed-transfer check our policies start from | Ours, unaudited |
| `mandate-tests` | A whole mandate on a test ledger, with real signatures | Tests only |

```sh
stellar contract build
cargo test
```
