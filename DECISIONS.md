# Decisions

Newest last. Each entry: what was decided and why.

## 2026-12-17: toolchain

- Node >=22.18 (runs TypeScript directly, so no build step or loader for scripts), pnpm 11.11.0.
- TypeScript 5.9.x, not 6 or 7: the newest majors are recent and we do not need them.
- Tests use `node:test`, which needs no dependency.
- Stellar CLI 30.1.0, soroban-sdk 30, `wasm32v1-none`, `@stellar/stellar-sdk` 17.x.
- OpenZeppelin `stellar-accounts` 0.8.0 (latest stable). 0.9.0-rc.1 exists and is not used.

## 2026-12-17: repository

- MIT licence, matching the permissive licensing of the libraries we build on.
- `mcp/` is created only when step 8 starts, so there is nothing to remove if Gate 2 fails.

## 2026-12-17: testnet funding

- USDC is bought with Friendbot XLM on the testnet exchange, so setup needs no captcha faucet and anyone can reproduce it.

## 2026-12-17: corrections to the original plan

- OpenZeppelin's context rules docs state there is no upper limit on rules per account (the plan said the docs do not say). Still to be tested. A rule allows at most 5 policies and 15 signers.
- `402md/agentcard` has no licence file, so it is read for reference only and no code is copied from it.
