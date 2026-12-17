# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: early build.** The payment path works on testnet: an agent pays an x402 endpoint from the owner's smart account, inside limits the contracts enforce. There is no app, mandate management, receipts or approvals yet.

## How to run

Prerequisites: Node 22.18+, pnpm 11, Rust 1.91+ with the `wasm32v1-none` target, and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet    # creates .env, funds testnet accounts with XLM and USDC
pnpm deploy:testnet --fresh   # builds and deploys your own contracts and account (first build takes a few minutes)
pnpm gate1            # checks the limits, expiry and removal on-chain (about 3 minutes)
pnpm gate1:x402       # pays an x402 endpoint from the smart account
pnpm test && pnpm typecheck
(cd contracts && cargo test)
```

`setup:testnet` uses public testnet services only (Friendbot and the testnet exchange). Testnet funds have no value. `deploy:testnet` rewrites `deployments/testnet.json` with your own IDs.

## On testnet

| Contract | ID |
|---|---|
| Smart account | [`CD656A…NIAE`](https://stellar.expert/explorer/testnet/contract/CD656AECP56HEQD6WZR3AULDGQREOS4SH37RRSGGGUZZIHV66LARNIAE) |
| Spending limit policy | [`CAY6KR…VZSR`](https://stellar.expert/explorer/testnet/contract/CAY6KRXZVPSDV6MVOZNFDZZFT4OQDO6JNWIXHNBEGZZDAZINJHPRVZSR) |
| ed25519 verifier | [`CCMU4D…DRTE`](https://stellar.expert/explorer/testnet/contract/CCMU4DCKVSN7N65BH6EA2HNB7ADFBXZDKXWXFSVHBFM2CZANKO45DRTE) |

| What happened | Transaction |
|---|---|
| Agent paid an x402 endpoint from the account (rule 1) | [`0467f916…`](https://stellar.expert/explorer/testnet/tx/0467f9166712db2811477513c2f5115ba38a4761250acc934cf539ff08b81c8f) |
| Agent paid 2 USDC inside a 5 USDC limit | [`63ebf227…`](https://stellar.expert/explorer/testnet/tx/63ebf227a373737afaddaf29025fefa872eb21c40a62efad6c188c3983ec1be7) |
| Payment over the limit **failed on the ledger** (`SpendingLimitExceeded`) | [`d48b52f8…`](https://stellar.expert/explorer/testnet/tx/d48b52f8592674995ff68cc9291d7fa61c59ff5ba591ef3b8300db28d0922d84) |
| Two further rules on the same account, each with its own budget | [`f7261cf3…`](https://stellar.expert/explorer/testnet/tx/f7261cf3980368c8810d4ba4783c362e3b01d9c26dc6964cf37b8122499676e5), [`a0945d82…`](https://stellar.expert/explorer/testnet/tx/a0945d82a37136cacc0397a98858fd80d14b32f047aaa008bb88f3ff899664ca) |
| Owner removed a rule | [`821b23ef…`](https://stellar.expert/explorer/testnet/tx/821b23ef6a972da7e7539a03ef00c04c59f95a04c07e530ec19e3e3344e0630c) |

## What is real and what is not

- The contracts, payments and rejections above are real testnet transactions. The limits are enforced by the contracts.
- The paid endpoints are our own test endpoints and return made-up data.
- We run our own x402 facilitator. Stock facilitators reject smart account payments that carry a spending limit, so a third-party merchant using one would refuse an Arche account. See [DECISIONS.md](DECISIONS.md).

## Layout

| Folder | Contents |
|---|---|
| `contracts/` | Soroban policy contracts (Rust) |
| `core/` | Smart account signing, contract calls, x402 payer |
| `backend/` | x402 facilitator; later indexer, receipts, anomaly rules, approvals |
| `app/` | Owner web app (PWA), not started |
| `agent/` | Test merchant; later the scripted demo agent |
| `deployments/` | Testnet contract IDs and transaction hashes |
| `scripts/` | Setup and operational scripts |

## License

MIT

## Credits

[OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) (MIT) for the smart account, context rules and policies, [x402](https://github.com/x402-foundation/x402) for the payment protocol and Stellar scheme.
