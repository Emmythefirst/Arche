# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: early build.** On testnet, the owner can create and end mandates, a scripted agent pays x402 endpoints under one inside limits the contracts enforce, and the owner can approve a refused payment once. There is no app, receipts or approval link yet.

## How to run

Prerequisites: Node 22.18+, pnpm 11, Rust 1.91+ with the `wasm32v1-none` target, and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet    # creates .env, funds testnet accounts with XLM and USDC
pnpm deploy:testnet --fresh   # builds and deploys your own contracts and account (first build takes a few minutes)
pnpm demo             # the story: mandate, payments, a refusal, an approval, the mandate ending
pnpm check:mandates   # checks every mandate limit on testnet (a few minutes)
pnpm check:approvals  # checks that an approval pays exactly once
pnpm test && pnpm typecheck
(cd contracts && cargo test)
```

`setup:testnet` uses public testnet services only (Friendbot and the testnet exchange). Testnet funds have no value. `deploy:testnet` rewrites `deployments/testnet.json` with your own IDs. The public testnet servers sometimes drop a request; if a script stops on a network error, run it again.

`pnpm demo` starts three test shops in the same process. Two are on the mandate's list and one is not. A scripted agent (not an AI) buys from them, retries a feed that keeps returning nothing, and reports what it was refused.

## How a mandate is enforced

A mandate is one [context rule](https://docs.openzeppelin.com/stellar-contracts/accounts/context-rules) on the owner's smart account: an agent key that may pay USDC, under three policies that must **all** pass, until the rule expires or the owner removes it.

| Limit | Enforced on-chain by | Whose code |
|---|---|---|
| Budget for the whole mandate | Spending limit policy | **OpenZeppelin's** library logic (`spending_limit`), in our wrapper contract |
| Maximum per payment | `tx-max-policy` | **Ours, unaudited** |
| Allowed recipients (1 to 20) | `recipient-allowlist-policy` | **Ours, unaudited** |
| Expiry, ending, which key may sign | Smart account context rules | **OpenZeppelin's** library (`stellar-accounts` 0.8.0), in our thin account and verifier contracts |
| An approved payment: this recipient, this exact amount, once | `one-time-payment-policy` | **Ours, unaudited** |

About "audited": OpenZeppelin published an [audit of release 0.8.0](https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits). It reviewed changes between two snapshots, including the spending limit and smart account code. The spending limit file in the release is unchanged from the audited snapshot; the smart account code has later changes. Our wrappers and our three policies have not been audited.

### Approvals

When a mandate refuses a payment, the owner can approve that one payment. It becomes a rule of its own: the agent may pay that recipient that exact amount, once, before it lapses. It does **not** draw on the mandate's budget: the owner is choosing to go beyond the mandate. It is tied to a recipient and an amount, not to a particular URL, because the chain cannot know what a payment is for.

Anomaly warnings and receipts are not built yet. When they are, they will be warnings and records, never limits.

## On testnet

| Contract | ID |
|---|---|
| Smart account | [`CA77BA…ABNA`](https://stellar.expert/explorer/testnet/contract/CA77BAMSXVDFCLYLVYUDT4NWOQNKV7XS7IEKUTPMER6OJUBLXSD6ABNA) |
| Spending limit policy | [`CBQD6Z…X4TF`](https://stellar.expert/explorer/testnet/contract/CBQD6ZEBFHQNMDADEMPNT67IIQD5IRHHGRC76HDIAK23R3W557SJX4TF) |
| Per-payment max policy | [`CC6PCU…KIFN`](https://stellar.expert/explorer/testnet/contract/CC6PCUNP4FZ47NDWRVONCGGHXUSGNDRRIQVADISOB2OEENNE7I2PKIFN) |
| Recipient allowlist policy | [`CAMQX3…B6VC`](https://stellar.expert/explorer/testnet/contract/CAMQX3YGBUGKI73YDSREODIX4FPXPP7AFXQWIDFBOKUXBGVQNQH6B6VC) |
| One-time payment policy | [`CCWTXS…YAQW`](https://stellar.expert/explorer/testnet/contract/CCWTXSZ4MZU7S3GSVT4MQYDUP4DLTG37PY5RMUL75AWMBTVTPE7BYAQW) |
| ed25519 verifier | [`CD5GTI…I26E`](https://stellar.expert/explorer/testnet/contract/CD5GTIPGLLVZD46QU6GCRDBPYGVU7WU2LJLRG6Q5OVHV4PJRZS34I26E) |

| What happened | Transaction |
|---|---|
| Demo: owner created the research mandate | [`f4ad12d0…`](https://stellar.expert/explorer/testnet/tx/f4ad12d0e7d2083841dfadf66c608ab6d646261df336ed7a2e828876ab6ab693) |
| Demo: agent paid an x402 endpoint under it | [`c0aa92c7…`](https://stellar.expert/explorer/testnet/tx/c0aa92c702e47529568b3b98763d062d7bf06f3bf94fa933e23d7bd427f96687) |
| Demo: owner approved a refused payment | [`f6291cd0…`](https://stellar.expert/explorer/testnet/tx/f6291cd0d5a910e26dc23168711061e1b6c1ed7f9c6defb7cabadba05174c462) |
| Demo: the approved payment | [`b4052eff…`](https://stellar.expert/explorer/testnet/tx/b4052eff611823714e80afa9d2c3669f6f48c2b598166033553d2cd25f92d613) |
| Demo: owner ended the mandate | [`9df91c94…`](https://stellar.expert/explorer/testnet/tx/9df91c949926e2480043de65c292e881321be2cf605c1799e808041f35ac5e00) |
| Payment of exactly the per-payment max | [`13ac1bbe…`](https://stellar.expert/explorer/testnet/tx/13ac1bbeece3b817bf6c0e19d92576c7a46de233c7edf8d0f88edbf8a3adaa77) |
| Two payments in one ledger: one applied | [`e57f99ee…`](https://stellar.expert/explorer/testnet/tx/e57f99ee5d38b39f9de376243694295a9d684696bfe37b4e5524fb8460176eac) |
| and the other **failed on the ledger** (over budget) | [`ee9f6b97…`](https://stellar.expert/explorer/testnet/tx/ee9f6b97e72331269dcfc647fe27c16eea06b0b484b5726bccc223d2b6ba7f46) |
| Two copies of an approved payment: one applied | [`3ce29974…`](https://stellar.expert/explorer/testnet/tx/3ce29974f489d65bfbf4448a55f0606a6edbc7203230a467ac2d5ed94ebf1e2a) |
| and the other **failed on the ledger** (already used) | [`ce0fef12…`](https://stellar.expert/explorer/testnet/tx/ce0fef12cc4ce27cff7cc7866d3fa09996f42a8c158e903f53827bdfc77e7174) |

Other refusals (above the max, unlisted recipient, expired, wrong key, replay) are rejected before a transaction is applied, so they have no hash. The scripts above reproduce each one with its error code.

## What is real and what is not

- The contracts, payments and limits above are real testnet transactions.
- The paid endpoints are our own test shops and return made-up data. The agent is a script, and in the demo the owner's approval is scripted too.
- We run our own x402 facilitator. Stock facilitators reject a smart account payment that carries a spending limit, so a third-party merchant using one would refuse an Arche account. See [DECISIONS.md](DECISIONS.md).
- A mandate's recipients are fixed: to change them, end it and create another. Muxed (`M...`) destinations are refused.
- Creating a mandate costs the owner about 0.3 to 0.5 testnet XLM in fees and storage rent (approvals cost less). One mandate can make at most 815 payments.
- Ending a mandate does not remove approvals made for it. They lapse on their own.
- The contract cannot know whether a task is finished. The owner ends the mandate.

## Layout

| Folder | Contents |
|---|---|
| `contracts/` | Soroban account, verifier and policies (Rust) |
| `core/` | Smart account signing, mandates, approvals, x402 payments |
| `backend/` | x402 facilitator; later indexer, receipts, anomaly rules, approvals |
| `app/` | Owner web app (PWA), not started |
| `agent/` | Scripted demo agent and test shops |
| `deployments/` | Testnet contract IDs and transaction hashes |
| `scripts/` | Setup, deploy, demo and on-chain checks |

## License

MIT

## Credits

[OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) (MIT) for the smart account, context rules and spending limit, and for the recipient guard our allowlist policy follows. [x402](https://github.com/x402-foundation/x402) for the payment protocol and Stellar scheme.
