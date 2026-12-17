# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: early build.** On testnet, the owner can create and end mandates, a scripted agent pays x402 endpoints under one inside limits the contracts enforce, and the owner can approve a refused payment once. Every payment and refusal gets a plain-language receipt. There is no app or approval link yet.

## How to run

Prerequisites: Node 22.18+, pnpm 11, Rust 1.91+ with the `wasm32v1-none` target, and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet    # creates .env, funds testnet accounts with XLM and USDC
pnpm deploy:testnet --fresh   # builds and deploys your own contracts and account (first build takes a few minutes)
pnpm demo             # the story: mandate, payments, a refusal, an approval, the mandate ending
pnpm receipts         # reads new payments from testnet and prints every receipt
pnpm check:mandates   # checks every mandate limit on testnet (a few minutes)
pnpm check:approvals  # checks that an approval pays exactly once
pnpm test && pnpm typecheck
(cd contracts && cargo test)
```

`setup:testnet` uses public testnet services only (Friendbot and the testnet exchange). Testnet funds have no value. `deploy:testnet` rewrites `deployments/testnet.json` with your own IDs. The public testnet servers sometimes drop a request; if a script stops on a network error, run it again.

`pnpm demo` starts three test shops in the same process. Two are on the mandate's list and one is not. A scripted agent (not an AI) buys from them, retries a feed that keeps returning nothing, and reports what it was refused.

## The app

`pnpm app` starts it on this machine: the landing page at `/`, the owner's screens at `/app` and the one-time approval link at `/approve`.

**The screens are not connected to the backend yet.** They are a faithful build of our design and show its sample data: the names, amounts, warnings and transaction hashes on them are invented and are not on testnet. The server side of owner actions (`/api/actions`: create and end a mandate, pause, freeze, signed by Freighter or in a labelled demo mode) works and is checked by `pnpm check:app`, but no screen calls it yet.

## How a mandate is enforced

A mandate is one [context rule](https://docs.openzeppelin.com/stellar-contracts/accounts/context-rules) on the owner's smart account: an agent key that may pay USDC, under three policies that must **all** pass, until the rule expires or the owner removes it.

| Limit | Enforced on-chain by | Whose code |
|---|---|---|
| Budget for the whole mandate | Spending limit policy | **OpenZeppelin's** library logic (`spending_limit`), in our wrapper contract |
| Maximum per payment | `tx-max-policy` | **Ours, unaudited** |
| Allowed recipients (1 to 20) | `recipient-allowlist-policy` | **Ours, unaudited** |
| Expiry, ending, which key may sign | Smart account context rules | **OpenZeppelin's** library (`stellar-accounts` 0.8.0), in our account and verifier contracts |
| Pause all agents, freeze one | The account's own check, before anything else | **Ours, unaudited** |
| An approved payment: this recipient, this exact amount, once | `one-time-payment-policy` | **Ours, unaudited** |

About "audited": OpenZeppelin published an [audit of release 0.8.0](https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits). It reviewed changes between two snapshots, including the spending limit and smart account code. The spending limit file in the release is unchanged from the audited snapshot; the smart account code has later changes. Our wrappers, our three policies and the pause and freeze check have not been audited.

### Stopping agents

The owner can **pause** every agent or **freeze** one, each with a single transaction. Mandates and approvals stay as they are and work again when lifted. Both bind token rules only: a `Default` rule is an owner's rule and is never stopped, so the owner cannot be locked out.

### Who the owner is

The smart account's owner is an ordinary Stellar account (a `Delegated` signer). Everything the owner does is a plain transaction signature, so a wallet such as Freighter can control the account. By default the owner is the testnet key in `.env`; `pnpm deploy:testnet --fresh --owner G...` makes a wallet the owner instead.

### Approvals

When a mandate refuses a payment, the owner can approve that one payment. It becomes a rule of its own: the agent may pay that recipient that exact amount, once, before it lapses. It does **not** draw on the mandate's budget: the owner is choosing to go beyond the mandate. It is tied to a recipient and an amount, not to a particular URL, because the chain cannot know what a payment is for.

Anomaly warnings are not built yet. When they are, they will be warnings, never limits.

## Receipts

Each payment and each refusal gets one line, for example:

> Blocked: 0.60 USDC to Chain Reports (test shop), described by the seller as “Long report (test data)”, under mandate “research-depin”. Why: it is above the mandate's per-payment maximum.

- **A payment is "paid" only if testnet shows it.** The indexer reads the token's transfer events and takes the rule from the transaction's authorization. A payment the agent reports but the chain does not show is "unconfirmed".
- **Refusals exist only off-chain.** Nothing is submitted, so the record comes from the payment client. A client that does not report leaves no trace of what it was refused.
- **Who and what for:** names and trust labels come from a list we maintain ([deployments/merchants.json](deployments/merchants.json)); anyone else is "unrecognized". The description is the seller's own text, shortened and marked as theirs.
- The public RPC keeps about 7 days of events, so the indexer has to run at least that often.

## On testnet

| Contract | ID |
|---|---|
| Smart account | [`CC76GR…IWLD`](https://stellar.expert/explorer/testnet/contract/CC76GRKOY6W55AVGLLFMCCTJJZNQXRC4GPF44D2VAA6P2TSE7ZI7IWLD) |
| Spending limit policy | [`CC2BRO…KPQM`](https://stellar.expert/explorer/testnet/contract/CC2BROJLY7IBFJJICK45A3I7ZRQYQC6SSSZWBIUTKD7KITU5PLNQKPQM) |
| Per-payment max policy | [`CCPSZC…H25M`](https://stellar.expert/explorer/testnet/contract/CCPSZCIVQSYJXEOXZT7JQ4FLZIREXGZCXA2HVKH6TTWCBMS5WKZWH25M) |
| Recipient allowlist policy | [`CAPY3D…QSZZ`](https://stellar.expert/explorer/testnet/contract/CAPY3DTFBWRGFQMXRWMFJQW3DX6K7S6YNO2CC6H7FBS5JUFCNGWVQSZZ) |
| One-time payment policy | [`CCKKGI…B3PR`](https://stellar.expert/explorer/testnet/contract/CCKKGIWZW4633UQEYUG7ZWZSZTRAMQR5EY37HSLUK3YHYY3F7UNDB3PR) |
| ed25519 verifier | [`CABMAJ…P5NR`](https://stellar.expert/explorer/testnet/contract/CABMAJUHVMVDULZELQCQWQNWDSFIKOJUJ5WHRJBVFF3TCW34MTNOP5NR) |

| What happened | Transaction |
|---|---|
| Demo: owner created the research mandate | [`c10042bc…`](https://stellar.expert/explorer/testnet/tx/c10042bc43f1421cd86710fa0723068ecabbd9e4aa28f0071ca24ce7eb159d34) |
| Demo: agent paid an x402 endpoint under it | [`b9904252…`](https://stellar.expert/explorer/testnet/tx/b99042528e0c8ee0989996a18c0d24e80bdafe396e35c6195cf246b48952af22) |
| Demo: owner approved a refused payment | [`4911043c…`](https://stellar.expert/explorer/testnet/tx/4911043cae7efc0a08a0c18edd0e18a4abfbc526c7a345248ae29fdd32d30d95) |
| Demo: the approved payment | [`f5e726b9…`](https://stellar.expert/explorer/testnet/tx/f5e726b9bba142519234674a2f815e67cb65631d8681ec45a797cdc6d034d3df) |
| Demo: owner paused all agents | [`5c18fb4d…`](https://stellar.expert/explorer/testnet/tx/5c18fb4d796aa9b2d0f949362be63e9553311b73caf07796db74025643b706d3) |
| Demo: owner froze one agent | [`cb34f3dd…`](https://stellar.expert/explorer/testnet/tx/cb34f3dd37fd92182d4700fdb6ecbf2ab923f406b1c87aa2e313b05539f42fcf) |
| Demo: owner ended the mandate | [`ce830784…`](https://stellar.expert/explorer/testnet/tx/ce830784b392d8dac553243292c6f9b698230f988b3b58dd597794e95af0db38) |
| Payment of exactly the per-payment max | [`0716280a…`](https://stellar.expert/explorer/testnet/tx/0716280a1c8261c18d9c5f3658199e13928541d1c5cd8e2d56afca6a1b05896c) |
| Two payments in one ledger: one applied | [`d7c53cea…`](https://stellar.expert/explorer/testnet/tx/d7c53cea2d7c9b4b3fc37a8f953818232bedb13cb780d2a094a12ed591f6d2ed) |
| and the other **failed on the ledger** (over budget) | [`9e3ee39c…`](https://stellar.expert/explorer/testnet/tx/9e3ee39c8aa6e70c0128e9ce2988df57a86422012bcfd6803462000bf19c85d0) |
| Two copies of an approved payment: one applied | [`ba5cec54…`](https://stellar.expert/explorer/testnet/tx/ba5cec543cfbb9d24a612d5d009dc081e55a0b678de27c2274d5f9dd5133334e) |
| and the other **failed on the ledger** (already used) | [`001f25d4…`](https://stellar.expert/explorer/testnet/tx/001f25d44ae37808a5bdd25d8d7818a54a8b11ec3253f39eb3df1293203ac99c) |

Other refusals (above the max, unlisted recipient, expired, wrong key, paused, frozen, replay) are rejected before a transaction is applied, so they have no hash. The scripts above reproduce each one with its error code.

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
| `backend/` | x402 facilitator, indexer, receipts, merchant list; later anomaly rules and approval requests |
| `app/` | Owner web app (PWA), not started |
| `agent/` | Scripted demo agent and test shops |
| `deployments/` | Testnet contract IDs and transaction hashes |
| `scripts/` | Setup, deploy, demo and on-chain checks |

## License

MIT

## Credits

[OpenZeppelin stellar-contracts](https://github.com/OpenZeppelin/stellar-contracts) (MIT) for the smart account, context rules and spending limit, and for the recipient guard our allowlist policy follows. [x402](https://github.com/x402-foundation/x402) for the payment protocol and Stellar scheme.
