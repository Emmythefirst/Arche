# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: early build.** On testnet, the owner can create and end mandates, and an agent can pay x402 endpoints under one, inside limits the contracts enforce. There is no app, receipts or approvals yet.

## How to run

Prerequisites: Node 22.18+, pnpm 11, Rust 1.91+ with the `wasm32v1-none` target, and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet    # creates .env, funds testnet accounts with XLM and USDC
pnpm deploy:testnet --fresh   # builds and deploys your own contracts and account (first build takes a few minutes)
pnpm check:mandates   # creates mandates and checks every limit on testnet (a few minutes)
pnpm pay:x402         # an agent pays an x402 endpoint under a mandate, and is refused twice
pnpm test && pnpm typecheck
(cd contracts && cargo test)
```

`setup:testnet` uses public testnet services only (Friendbot and the testnet exchange). Testnet funds have no value. `deploy:testnet` rewrites `deployments/testnet.json` with your own IDs.

## How a mandate is enforced

A mandate is one [context rule](https://docs.openzeppelin.com/stellar-contracts/accounts/context-rules) on the owner's smart account: an agent key that may pay USDC, under three policies that must **all** pass, until the rule expires or the owner removes it.

| Limit | Enforced on-chain by | Whose code |
|---|---|---|
| Budget for the whole mandate | Spending limit policy | **OpenZeppelin's** library logic (`spending_limit`), in our wrapper contract |
| Maximum per payment | `tx-max-policy` | **Ours, unaudited** |
| Allowed recipients (1 to 20) | `recipient-allowlist-policy` | **Ours, unaudited** |
| Expiry, ending, which key may sign | Smart account context rules | **OpenZeppelin's** library (`stellar-accounts` 0.8.0), in our thin account and verifier contracts |

About "audited": OpenZeppelin published an [audit of release 0.8.0](https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits). It reviewed changes between two snapshots, including the spending limit and smart account code. The spending limit file in the release is unchanged from the audited snapshot; the smart account code has later changes. Our wrappers and our two policies have not been audited.

Anomaly warnings and receipts are not built yet. When they are, they will be warnings and records, never limits.

## On testnet

| Contract | ID |
|---|---|
| Smart account | [`CCMQWS…KZQQ`](https://stellar.expert/explorer/testnet/contract/CCMQWSDAARDXHECXJN6NAC6M2NM7AL746XWUGUXHBGEHBLJC2TFCKZQQ) |
| Spending limit policy | [`CB6RYZ…E4FG`](https://stellar.expert/explorer/testnet/contract/CB6RYZ6PYIZRLTKDCIUM4KVYM3BM2PWOX5TH5VAIT5UWKZ4D5B5XE4FG) |
| Per-payment max policy | [`CCJVLP…GQNW`](https://stellar.expert/explorer/testnet/contract/CCJVLP2Q5YXIHWGIFVDPXGSVTUKYBK7W6QWYW5BFUEVNFJPC2WYWGQNW) |
| Recipient allowlist policy | [`CCNJ47…LTML`](https://stellar.expert/explorer/testnet/contract/CCNJ476UUKRKJP575EM5TDVUTYOAOR5OOQ7ERXVIMLH4ZAT4EVN4LTML) |
| ed25519 verifier | [`CCHBRA…7LBT`](https://stellar.expert/explorer/testnet/contract/CCHBRA7DS7623BFXAO4WKK7LGDOY7YJDYADMNGV24MNUD6CRXWKJ7LBT) |

| What happened | Transaction |
|---|---|
| Agent paid an x402 endpoint under a mandate | [`a4269187…`](https://stellar.expert/explorer/testnet/tx/a4269187bed2fb3b3ca85d161765ff9271a37e499c5b9a57bc34c80d07530a87) |
| Payment inside a mandate | [`ee53c202…`](https://stellar.expert/explorer/testnet/tx/ee53c202046b5d0dbbbcab036e51e10080953acc580f5ce796297c14dfb051c4) |
| Payment of exactly the per-payment max | [`31fe14b0…`](https://stellar.expert/explorer/testnet/tx/31fe14b0061304ff57851a46ad99ed3d8ac373b16f44498ab011b74297dafd49) |
| A second mandate still paying after the first was used up | [`f942a002…`](https://stellar.expert/explorer/testnet/tx/f942a002fd125bf3c9233af992eed9ee243a02d37e1da154aacbf90eec1c6696) |
| Two payments in one ledger: one applied | [`a1fe47ad…`](https://stellar.expert/explorer/testnet/tx/a1fe47ad4be0ebbbc9e0bb8266ef43230a08f883553ee46e42e40eac3b9d7067) |
| and the other **failed on the ledger** (over budget) | [`5421e7a7…`](https://stellar.expert/explorer/testnet/tx/5421e7a7031d36af2e88cbe31b23a0992f2e5724af8c47783c9c3c4ae54de48d) |
| Owner ended a mandate | [`00177848…`](https://stellar.expert/explorer/testnet/tx/00177848d069701d2c517e09de914b6f7d21e89f43d44f5876dc9207590a02eb) |

Other refusals (above the max, unlisted recipient, expired, wrong key, replay) are rejected before a transaction is applied, so they have no hash. `pnpm check:mandates` reproduces each one with its error code.

## What is real and what is not

- The contracts, payments and limits above are real testnet transactions.
- The paid endpoints are our own test endpoints and return made-up data.
- We run our own x402 facilitator. Stock facilitators reject a smart account payment that carries a spending limit, so a third-party merchant using one would refuse an Arche account. See [DECISIONS.md](DECISIONS.md).
- A mandate's recipients are fixed: to change them, end it and create another. Muxed (`M...`) destinations are refused.
- Creating a mandate costs the owner about 0.3 to 0.5 testnet XLM in fees and storage rent. One mandate can make at most 815 payments.
- The contract cannot know whether a task is finished. The owner ends the mandate.

## Layout

| Folder | Contents |
|---|---|
| `contracts/` | Soroban account, verifier and policies (Rust) |
| `core/` | Smart account signing, mandates, x402 payer |
| `backend/` | x402 facilitator; later indexer, receipts, anomaly rules, approvals |
| `app/` | Owner web app (PWA), not started |
| `agent/` | Test merchant; later the scripted demo agent |
| `deployments/` | Testnet contract IDs and transaction hashes |
| `scripts/` | Setup, deploy and on-chain checks |

## License

MIT

## Credits

[OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) (MIT) for the smart account, context rules and spending limit, and for the recipient guard our allowlist policy follows. [x402](https://github.com/x402-foundation/x402) for the payment protocol and Stellar scheme.
