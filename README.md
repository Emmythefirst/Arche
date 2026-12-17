# Arche

**Money authorized for a purpose.** Arche lets the owner of an AI agent authorize it to spend for one specific task (a budget, a per-payment maximum, allowed merchants and an expiry), then see and understand what it did. Built on Stellar testnet for Stellar Hacks: Full Orbit.

**Status: early build.** Only the project setup below exists so far. No contracts are deployed yet.

## How to run

Prerequisites: Node 22.18+, pnpm 11. Contracts (not written yet) will also need Rust 1.91+, the `wasm32v1-none` target and Stellar CLI 30+.

```sh
pnpm install
pnpm setup:testnet   # creates .env, funds testnet accounts with XLM and USDC
pnpm test
pnpm typecheck
```

`setup:testnet` uses public testnet services only (Friendbot and the testnet exchange). Testnet funds have no value.

## Layout

| Folder | Contents |
|---|---|
| `contracts/` | Soroban policy contracts (Rust) |
| `backend/` | Indexer, receipts, anomaly rules, approvals |
| `app/` | Owner web app (PWA) |
| `agent/` | Scripted demo agent and test merchants |
| `deployments/` | Testnet contract IDs and transaction hashes |
| `scripts/` | Setup and operational scripts |

## License

MIT
