Arche's backend, used as a library by the app and the scripts.

| File | What it does |
|---|---|
| `src/facilitator.ts` | Our x402 facilitator |
| `src/indexer.ts` | Reads the account's payments from testnet |
| `src/store.ts` | SQLite: rules, attempts, confirmed payments, approval requests |
| `src/purchase.ts` | One purchase by our agent: pay, record, file a refusal |
| `src/receipts.ts` | Plain-language receipts |
| `src/requests.ts` | Approval requests and their single use |
| `src/warnings.ts` | Fixed rules that point out unusual spending |
| `src/dry-run.ts` | Every limit of a mandate, checked without sending |
| `src/stats.ts`, `src/overview.ts` | Agent history and the state of each mandate |
| `src/registry.ts`, `src/fx.ts` | The services we know; the naira rate |
