Arche's backend, used as a library by the scripts (and later by the app and MCP server).

| File | What it does |
|---|---|
| `src/facilitator.ts` | Our x402 facilitator |
| `src/indexer.ts` | Reads the account's payments from testnet |
| `src/store.ts` | SQLite: rules, the agent's attempts, confirmed payments |
| `src/receipts.ts` | Turns those into plain-language receipts |
| `src/registry.ts` | The merchants we know |

Anomaly rules and approval requests come later.
